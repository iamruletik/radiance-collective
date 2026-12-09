import { Vector2, Color, Vector3, Matrix4 } from 'three/webgpu'
import { smoothstep, mx_noise_float as noise, time, pow, uniform, positionLocal, mix, vec3, atan, exp, cos, screenUV, sin, float } from 'three/tsl'

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const SOFT_SHELL_BLEND = 0.5;
const WHITE_HOVER_LIGHT = 1.3;

// 15–17 · Powder Force: the frosted glass of 10 as the resting finish (soft, slightly see-through,
// with its studio highlights), force lines wrapped around the tube, and a hover that starts at the
// cursor: the touched part hardens into polished metal while the bloom swells out along the ring.
export default class PowderForceSurface {
    constructor(finish, gradient = null, forceLines = true) {
        this.finish = finish;
        this.gradient = gradient;
        this.forceLines = forceLines;
        this.hoverWhiteRadius = uniform(0);
        this.toLocal = new Matrix4();
        this.viewKey = new Vector3();
        this.viewUp = new Vector3(0, 1, 0);
        this.localKey = new Vector3();
        this.localUp = new Vector3();
        this.localEye = new Vector3();
        this.viewShellLight = new Vector3();
        this.localShellLight = new Vector3();
        // Lights stay fixed to the camera while the halo turns with the scroll.
        const perObject = (value, read) => uniform(value).onObjectUpdate((frame) => {
            this.sync(frame);
            return read();
        });
        this.eye = perObject(new Vector3(), () => this.localEye);
        this.key = perObject(new Vector3(), () => this.localKey);
        this.up = perObject(new Vector3(), () => this.localUp);
        this.shellLight = perObject(new Vector3(), () => this.localShellLight);

        this.ringRadius = uniform(24);
        this.tubeRadius = uniform(3);
        const color = () => uniform(new Color());
        this.metalSky = color();
        this.metalMid = color();
        this.metalGround = color();
        this.metalBlushColor = color();
        this.lineColor = color();
        this.coreColor = color();
        this.flowRose = color();
        this.flowYellow = color();
        this.flowAmber = color();
        this.flowAmount = uniform(0);
        this.flowShadows = uniform(0);
        this.flowSheen = uniform(0);
        this.flowRadiance = uniform(0);
        this.flowPolish = uniform(0);
        this.flowStripWidth = uniform(0.22);
        this.flowWidth = uniform(0.55);
        this.flowBend = uniform(0);
        this.flowArcs = uniform(1);
        this.flowPhase = uniform(0);
        this.flowSpeed = uniform(0);
        // Hover glow: the energy shell of 11 (Shell & Light), shown only inside the hover spot.
        this.shellBodyColor = color();
        this.shellDeepColor = color();
        this.shellInnerColor = color();
        this.shellGhostColor = color();
        this.shellSheenColor = color();
        this.shellOpacity = uniform(0);
        this.shellGhostOpacity = uniform(0.24);
        this.shellInnerOpacity = uniform(0.75);
        this.shellLightIntensity = uniform(0.75);
        this.shellAmbient = uniform(0.5);
        this.shellRim = uniform(0);
        this.shellRimPower = uniform(0.5);
        this.shellSheen = uniform(1.2);
        this.shellSheenExponent = uniform(20);
        this.shellBrightness = uniform(1);
        this.shellAmount = uniform(1);

        this.metalAmount = uniform(1);
        this.metalSharpness = uniform(160);
        this.metalSpecular = uniform(1.2);
        this.horizon = uniform(0.8);
        this.horizonWidth = uniform(0.06);
        this.metalBlush = uniform(0.35);
        this.metalBrightness = uniform(1);
        this.seeThroughOnHover = uniform(0);

        this.bands = uniform(3);
        this.twist = uniform(2);
        this.coverage = uniform(0.5);
        this.lineWidth = uniform(0.12);
        this.lineSoftness = uniform(0.8);
        this.lineBase = uniform(0.35);
        this.lineLift = uniform(0);
        this.lineHover = uniform(2.5);
        this.coreHover = uniform(2);
        this.loopRate = uniform(TAU / 8);
        this.roll = uniform(1);
        this.ringFlow = uniform(0);
        this.morph = uniform(1);
        this.noiseScale = uniform(0.3);
        this.noiseAmount = uniform(0.9);
        this.detail = uniform(0.3);

        // Hover: the level follows the hover bloom's own ease; the spot grows from the cursor.
        this.hover = uniform(0);
        this.cursor = uniform(new Vector2(0.5, 0.5));
        this.screen = uniform(new Vector2(1, 1));
        this.spotRadius = uniform(160);
        this.spotSoftness = uniform(0.6);

        this.surface = {
            opacity: null,
            maskOpacity: true,
            smoothShadow: true,
            advance: (delta, effects) => this.advance(delta, effects),
        };
        this.built = false;
    }

    sync({ object, camera }) {
        this.toLocal.multiplyMatrices(camera.matrixWorldInverse, object.matrixWorld).invert();
        this.localEye.setFromMatrixPosition(this.toLocal);
        this.localKey.copy(this.viewKey).transformDirection(this.toLocal);
        this.localUp.copy(this.viewUp).transformDirection(this.toLocal);
        this.localShellLight.copy(this.viewShellLight).transformDirection(this.toLocal);
    }

    advance(delta, effects) {
        const s = this.settings;
        if (!s || !effects) return;
        this.gradient?.advance(delta, this.flowSpeed.value);
        const boost = s.hoverBloomBoost;
        const level = boost > 0 ? Math.min(1, Math.max(0, effects.bloomAmount.value / boost)) : 0;
        this.hover.value = level;
        this.cursor.value.copy(effects.cursor.value);
        this.screen.value.copy(effects.screen.value);
        // The bloom swells out from the touched point instead of appearing at full size.
        const grow = s.hoverGrowStart + (1 - s.hoverGrowStart) * Math.sqrt(level);
        effects.bloomRadius.value = s.hoverBloomRadius * grow;
        this.spotRadius.value = s.hoverMetalRadius * grow * effects.effectScale.value;
        // Widen the bloom while hovered so the light can leave the mesh.
        if (effects.bloom) effects.bloom.radius.value = s.bloomRadius + (s.hoverBloomWidth - s.bloomRadius) * level;
    }

    // Distance-like field of the force fronts around the tube: 0 is a line.
    field(ring, tube, loop) {
        const band = cos(tube.mul(this.bands).add(ring.mul(this.twist)).sub(loop.mul(this.roll)));
        const reach = this.ringRadius.div(this.tubeRadius).add(cos(tube));
        const drift = vec3(cos(loop), sin(loop).mul(0.7), sin(loop).mul(0.7)).mul(this.morph);
        const flowing = ring.sub(loop.mul(this.ringFlow));
        const point = vec3(cos(flowing).mul(reach), sin(flowing).mul(reach), sin(tube))
            .mul(this.noiseScale).add(drift);
        const fine = noise(point.mul(2.13).add(vec3(3.1, -1.7, 5.3))).mul(this.detail);
        const ragged = noise(point).add(fine).div(this.detail.mul(0.5).add(1));
        return band.add(ragged.mul(this.noiseAmount)).sub(this.coverage.mul(-2).add(1));
    }

    build(finish) {
        const position = positionLocal;
        const flat = vec3(position.x, position.y, 0);
        const center = flat.normalize().mul(this.ringRadius);
        const normal = position.sub(center).normalize();
        const toEye = this.eye.sub(position).normalize();
        const facing = normal.dot(toEye).abs().min(1);
        const fresnel = facing.oneMinus();
        const reflected = toEye.negate().reflect(normal);
        const upness = normal.dot(this.up);

        // Where the cursor touched: a soft spot that grows with the hover level.
        const offset = screenUV.sub(this.cursor).mul(this.screen);
        const spot = smoothstep(this.spotRadius.mul(this.spotSoftness.oneMinus()), this.spotRadius, offset.length())
            .oneMinus().mul(this.hover);
        const hard = spot.mul(this.metalAmount).saturate();
        const hoverWhiteRadius = this.hoverWhiteRadius;
        const light = smoothstep(0, hoverWhiteRadius.max(0.001), offset.length()).oneMinus()
            .mul(this.hover).mul(hoverWhiteRadius.greaterThan(0).select(1, 0));
        const addHoverLight = body => mix(body, vec3(WHITE_HOVER_LIGHT), light);

        // Metal: a studio reflection — bright sky, a hot horizon line and a dark warm floor.
        const height = reflected.dot(this.up);
        const sky = mix(this.metalMid, this.metalSky, smoothstep(0.02, 0.6, height));
        const floor = mix(this.metalMid.mul(0.55), this.metalGround, smoothstep(-0.02, -0.45, height));
        const environment = mix(floor, sky, smoothstep(-0.05, 0.05, height));
        const across = height.div(this.horizonWidth);
        const horizonLine = exp(across.mul(across).negate()).mul(this.horizon);
        const glint = pow(reflected.dot(this.key).max(0), this.metalSharpness).mul(this.metalSpecular);
        const metalBody = environment.add(this.metalSky.mul(horizonLine)).add(this.metalSky.mul(glint))
            .add(this.metalSky.mul(pow(fresnel, 4).mul(0.35)));
        const underside = smoothstep(-0.1, -0.85, upness).add(fresnel.mul(0.35)).saturate();
        const metal = mix(metalBody, metalBody.mul(this.metalBlushColor).mul(1.25), underside.mul(this.metalBlush))
            .mul(this.metalBrightness);
        if (!this.forceLines) {
            const shell = this.shellGlow(position, center, normal, toEye, fresnel);
            const glowWeight = spot.mul(this.shellAmount);
            const body = mix(finish.color, metal, hard);
            this.surface.color = addHoverLight(body.mul(shell.alpha.mul(glowWeight.min(1)).oneMinus()).add(shell.light.mul(glowWeight)));
            this.surface.backdrop = finish.backdrop.mul(mix(1, this.seeThroughOnHover, hard));
            this.surface.opacity = finish.opacity;
            return;
        }
        const ring = atan(position.y, position.x);
        const tube = atan(position.z, flat.length().sub(this.ringRadius));
        const glaze = this.colorFlow(ring, tube, reflected, facing, upness);
        const paintedFinish = mix(finish.color, glaze.light, this.flowAmount);
        const body = this.gradient ? paintedFinish : mix(paintedFinish, metal, hard);

        // The broad color bands dominate at rest. The original force fronts return inside the hover spot.
        const loop = time.mul(this.loopRate);
        const distance = this.field(ring, tube, loop);
        const width = distance.div(this.lineWidth);
        const core = exp(width.mul(width).negate());
        const spread = exp(distance.abs().div(this.lineWidth.mul(this.lineSoftness.mul(3).add(0.4))).negate());
        const line = core.add(spread.mul(0.35)).saturate();
        const restLines = this.flowAmount.mul(spot.oneMinus()).mul(0.95).oneMinus();
        const lineTint = this.gradient ? glaze.pigment : this.lineColor;
        const painted = mix(body, lineTint, line.mul(this.lineBase).mul(restLines).saturate())
            .add(lineTint.mul(line.mul(this.lineLift).mul(restLines)));
        const heat = this.lineColor.mul(line.mul(this.lineHover)).add(this.coreColor.mul(pow(core, 3).mul(this.coreHover)));

        // Energy shell of 11 over the hovered part: lit shell, ghost film where the fronts dissolve it,
        // and the inner far wall seen through the tube.
        const shell = this.shellGlow(position, center, normal, toEye, fresnel, distance);
        const glowWeight = spot.mul(this.shellAmount);
        const baseTransmission = this.flowAmount.mul(glaze.coverage).oneMinus();
        if (this.gradient) {
            // Keep the ramp on the surface. The cursor adds light with the local pigment.
            const luma = vec3(0.2126, 0.7152, 0.0722);
            const reflection = metal.dot(luma).mul(this.metalAmount).mul(0.11);
            const energy = heat.dot(luma).mul(0.10).add(shell.light.dot(luma).mul(this.shellAmount).mul(0.22))
                .add(reflection).add(0.19).min(0.52);
            this.surface.color = painted.add(glaze.pigment.mul(energy).mul(spot));
            this.surface.backdrop = finish.backdrop.mul(baseTransmission);
        } else {
            const over = glowWeight.min(1);
            const extra = glowWeight.sub(1).max(0);
            const glowing = painted.mul(shell.alpha.mul(over).oneMinus()).add(shell.light.mul(over))
                .add(shell.light.mul(extra));
            this.surface.color = addHoverLight(glowing.add(heat.mul(spot)));
            const restTransmission = this.flowAmount.mul(glaze.coverage).mul(hard.oneMinus()).oneMinus();
            this.surface.backdrop = finish.backdrop.mul(restTransmission).mul(mix(1, this.seeThroughOnHover, hard));
        }
        this.surface.opacity = finish.opacity;
    }

    colorFlow(ring, tube, reflected, facing, upness) {
        // Integer harmonics close at the seams. The bend carries each band along and around the torus.
        const movement = this.gradient?.phase ?? time.mul(this.flowSpeed);
        const arc = this.gradient ? ring : ring.mul(this.flowArcs);
        const phase = arc.add(this.flowPhase).add(movement);
        const fold = tube.add(sin(phase).mul(this.flowBend)).add(cos(phase).mul(0.22));
        const wave = cos(phase.add(sin(fold).mul(this.flowBend).mul(0.55))).mul(0.66)
            .add(cos(fold.sub(0.55)).mul(0.29)).add(reflected.dot(this.up).mul(0.14));
        const rose = smoothstep(this.flowWidth.negate(), this.flowWidth, wave);
        const mapped = this.gradient?.palette({
            phase, tube, reflected, up: this.up, width: this.flowWidth, bend: this.flowBend,
        });
        const pigment = mapped ?? mix(this.flowYellow, this.flowRose, rose);
        const turnedAway = upness.mul(-0.49).add(cos(fold.add(1.15)).mul(0.25)).add(0.28);
        const shade = smoothstep(0.04, 0.83, turnedAway).mul(this.flowShadows);
        const shaded = mapped
            ? pigment.mul(shade.mul(0.33).oneMinus())
            : mix(pigment, this.flowAmber, shade).mul(shade.mul(0.18).oneMinus());

        // A broad studio reflection follows the fold and rolls off along the arc.
        const reflectedLight = smoothstep(-0.24, 0.93, reflected.dot(this.key));
        const acrossFold = smoothstep(-0.38, 0.94, cos(fold.sub(0.65)));
        const longArc = smoothstep(-0.7, 0.9, cos(phase.sub(0.9))).mul(0.56).add(0.44);
        const sheen = reflectedLight.mul(0.64).add(acrossFold.mul(0.36)).mul(longArc).mul(this.flowSheen);
        const coverage = mix(0.46, 0.79, facing);
        // Light caught inside the clear wall. Keep the orange folds deeper than the lit body.
        const innerPath = smoothstep(-0.55, 0.88, cos(fold.sub(0.42))).mul(0.59).add(0.41);
        const innerLight = pigment.mul(innerPath).mul(shade.mul(0.65).oneMinus())
            .mul(this.flowRadiance).mul(0.56);

        // A single elongated studio panel follows the reflected ray. Its height drifts along
        // the arc so the highlight does not read like a bright outline on the whole mesh.
        const panelHeight = sin(phase.add(0.35)).mul(0.22).add(0.4);
        const acrossPanel = reflected.dot(this.up).sub(panelHeight).div(this.flowStripWidth);
        const panel = exp(acrossPanel.mul(acrossPanel).negate());
        const panelLength = smoothstep(-0.48, 0.91, reflected.dot(this.key)).mul(0.74).add(0.26);
        const studioLight = vec3(1, 0.94, 0.84).mul(panel.mul(panelLength).mul(this.flowPolish));

        const light = shaded.mul(coverage).add(innerLight).add(studioLight).add(vec3(1, 0.92, 0.74).mul(sheen));
        return { light: this.gradient ? this.gradient.applyGrain(light) : light, coverage, pigment };
    }

    shellGlow(position, center, normal, toEye, fresnel, distance) {
        const soft = this.lineWidth.mul(0.18).add(0.004);
        const rim = pow(fresnel, this.shellRimPower);
        const wrap = normal.dot(this.shellLight).add(0.6).div(1.6).saturate();
        const lit = this.shellAmbient.add(wrap.mul(wrap).mul(this.shellLightIntensity)).saturate();
        const half = this.shellLight.add(toEye).normalize();
        const sheen = pow(normal.dot(half).saturate(), this.shellSheenExponent).mul(this.shellSheen);
        const body = mix(this.shellDeepColor, this.shellBodyColor, lit)
            .add(this.shellGhostColor.mul(rim.mul(this.shellRim))).add(this.shellSheenColor.mul(sheen));
        const ghost = this.shellGhostColor.mul(rim.mul(0.4).add(0.6));
        const ghostAlpha = this.shellGhostOpacity.mul(rim.mul(0.7).add(0.3));
        const solid = distance ? smoothstep(soft.negate(), soft, distance) : float(SOFT_SHELL_BLEND);
        const frontColor = mix(ghost, body, solid);
        const frontAlpha = mix(ghostAlpha, this.shellOpacity, solid).saturate();

        // Far wall: where the view ray leaves the tube on the inside of the other side.
        const axis = vec3(position.y.negate(), position.x, 0).normalize();
        const ray = toEye.negate();
        const offset = position.sub(center);
        const flatOffset = offset.sub(axis.mul(offset.dot(axis)));
        const flatRay = ray.sub(axis.mul(ray.dot(axis)));
        const a = flatRay.dot(flatRay).max(1e-5);
        const b = flatOffset.dot(flatRay);
        const c = flatOffset.dot(flatOffset).sub(this.tubeRadius.mul(this.tubeRadius));
        const longest = this.ringRadius.mul(this.tubeRadius).sqrt().mul(4);
        const chord = b.negate().add(b.mul(b).sub(a.mul(c)).max(0).sqrt()).div(a).max(0).min(longest);
        const exit = position.add(ray.mul(chord));
        const exitFlat = vec3(exit.x, exit.y, 0);
        const exitCenter = exitFlat.normalize().mul(this.ringRadius);
        const inward = exitCenter.sub(exit).normalize();
        const depth = chord.div(this.tubeRadius.mul(2)).saturate();
        const inner = mix(this.shellInnerColor, this.shellDeepColor, depth.mul(0.3))
            .mul(inward.dot(this.shellLight).mul(0.15).add(0.85));
        const backAlpha = this.shellInnerOpacity.mul(depth.mul(0.5).add(0.5));

        const through = frontAlpha.oneMinus();
        const alpha = frontAlpha.add(backAlpha.mul(through));
        const light = frontColor.mul(frontAlpha).add(inner.mul(backAlpha).mul(through)).mul(this.shellBrightness);
        return { light, alpha };
    }

    deactivate() {
        this.hover.value = 0;
    }

    refresh(settings, geometry) {
        this.settings = settings;
        this.hoverWhiteRadius.value = settings.hoverWhiteRadius ?? 0;
        const finish = this.finish.refresh(settings, geometry);
        if (!this.built) {
            this.build(finish);
            this.built = true;
        }
        this.ringRadius.value = geometry.radius;
        this.tubeRadius.value = geometry.tube;
        for (const key of ["metalSky", "metalMid", "metalGround", "metalBlushColor", "lineColor", "coreColor"]) {
            this[key].value.set(settings[key]);
        }
        this.flowAmount.value = settings.flowAmount ?? 0;
        if (settings.flowAmount !== undefined) {
            for (const key of ["flowRose", "flowYellow", "flowAmber"]) this[key].value.set(settings[key]);
            for (const key of ["flowShadows", "flowSheen", "flowRadiance", "flowPolish", "flowStripWidth", "flowWidth", "flowBend"]) {
                this[key].value = settings[key];
            }
            this.flowArcs.value = Math.round(settings.flowArcs);
            this.flowPhase.value = settings.flowPhase * DEG;
            this.flowSpeed.value = settings.flowSpeed * DEG;
        }
        this.gradient?.refresh(settings);
        this.metalAmount.value = settings.metalAmount;
        this.metalSharpness.value = 8 + (1 - settings.metalSoftness) ** 2 * 400;
        this.metalSpecular.value = settings.metalSpecular;
        this.horizon.value = settings.horizon;
        this.horizonWidth.value = settings.horizonWidth;
        this.metalBlush.value = settings.metalBlush;
        this.metalBrightness.value = settings.metalBrightness;
        this.seeThroughOnHover.value = settings.metalSeeThrough;
        this.spotSoftness.value = settings.hoverMetalSoftness;
        for (const key of ["shellBodyColor", "shellDeepColor", "shellInnerColor", "shellGhostColor", "shellSheenColor"]) {
            this[key].value.set(settings[key]);
        }
        this.shellOpacity.value = settings.shellOpacity;
        this.shellGhostOpacity.value = settings.shellGhostOpacity;
        this.shellInnerOpacity.value = settings.shellInnerOpacity;
        this.shellLightIntensity.value = settings.shellLight;
        this.shellAmbient.value = settings.shellAmbient;
        this.shellRim.value = settings.shellRim;
        this.shellRimPower.value = settings.shellRimPower;
        this.shellSheen.value = settings.shellSheen;
        // Softness 0 is a tight glint, 1 a wide satin glow (as in 11).
        this.shellSheenExponent.value = 4 + (1 - settings.shellSheenSoftness) ** 2 * 120;
        this.shellBrightness.value = settings.shellBrightness;
        this.shellAmount.value = settings.shellHoverAmount;
        const shellAzimuth = settings.shellLightAzimuth * DEG;
        const shellElevation = settings.shellLightElevation * DEG;
        this.viewShellLight.set(Math.sin(shellAzimuth) * Math.cos(shellElevation), Math.sin(shellElevation),
            Math.cos(shellAzimuth) * Math.cos(shellElevation));

        // Whole numbers keep the fronts seamless around the ring and the loop exact.
        this.bands.value = Math.round(settings.bands);
        this.twist.value = Math.round(settings.twist);
        this.coverage.value = settings.coverage;
        this.lineWidth.value = settings.lineWidth;
        this.lineSoftness.value = settings.lineSoftness;
        this.lineBase.value = settings.lineBase;
        this.lineLift.value = settings.lineLift;
        this.lineHover.value = settings.lineHover;
        this.coreHover.value = settings.coreHover;
        this.loopRate.value = TAU / settings.cycle;
        this.roll.value = Math.round(settings.roll);
        this.ringFlow.value = Math.round(settings.ringFlow);
        this.morph.value = settings.morph;
        this.noiseScale.value = settings.noiseScale;
        this.noiseAmount.value = settings.noiseAmount;
        this.detail.value = settings.detail;

        const azimuth = settings.keyAzimuth * DEG;
        const elevation = settings.keyElevation * DEG;
        this.viewKey.set(Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation), Math.cos(azimuth) * Math.cos(elevation));
        return this.surface;
    }
}
