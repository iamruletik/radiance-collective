import {
    B as smoothstep,
    D as noise,
    G as time,
    I as pow,
    K as uniform,
    P as positionLocal,
    T as mix,
    X as vec3,
    ct as Color,
    d as atan,
    h as exp,
    jt as Vector3,
    ht as Matrix4,
    p as cos,
    z as sin,
} from "./three.tsl-DzeAb1E3.js";
import { contour, fieldFlow } from "./FieldLines.js";
import HaloEmbers from "./HaloEmbers.js";

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;

// 11 · Force Lines: overlapping, burning flakes follow the torus in both directions.
// The slower dissolving field drives the burn along each piece.
export default class ForceLinesSurface {
    constructor(halo) {
        this.toLocal = new Matrix4();
        this.viewLight = new Vector3();
        this.localLight = new Vector3();
        this.localEye = new Vector3();
        // The light stays fixed to the camera while the halo turns with the scroll.
        const perObject = (value, read) => uniform(value).onObjectUpdate((frame) => {
            this.sync(frame);
            return read();
        });
        this.eye = perObject(new Vector3(), () => this.localEye);
        this.light = perObject(new Vector3(), () => this.localLight);

        this.ringRadius = uniform(24);
        this.tubeRadius = uniform(4);
        const color = () => uniform(new Color());
        this.bodyColor = color();
        this.deepColor = color();
        this.innerColor = color();
        this.ghostColor = color();
        this.sheenColor = color();
        this.lineColor = color();
        this.coreColor = color();

        this.bands = uniform(1);
        this.twist = uniform(2);
        this.coverage = uniform(0.55);
        this.lineWidth = uniform(0.07);
        this.lineEdgeBlur = uniform(0);
        this.silhouetteFade = uniform(0);
        this.flakeWidth = uniform(0.195);
        this.flakeBreakup = uniform(0.61);
        this.shellFill = uniform(0.055);
        this.lineSoftness = uniform(1);
        this.lineIntensity = uniform(2);
        this.coreIntensity = uniform(2);
        this.backLines = uniform(0.5);

        this.loopRate = uniform(TAU / 3);
        this.roll = uniform(1);
        this.ringFlow = uniform(0);
        this.breathing = uniform(0.35);
        this.morph = uniform(0.8);

        this.noiseScale = uniform(1);
        this.noiseAmount = uniform(0.7);
        this.detail = uniform(0.5);
        this.veinIntensity = uniform(0.3);
        this.veinScale = uniform(1.6);

        this.filamentCount = uniform(7);
        this.filamentTwist = uniform(3);
        this.filamentWidth = uniform(0.08);
        this.filamentFlow = uniform(1);
        this.filamentIntensity = uniform(0.5);

        this.bodyOpacity = uniform(0.85);
        this.ghostOpacity = uniform(0.18);
        this.innerOpacity = uniform(0.75);
        this.lightIntensity = uniform(1);
        this.ambient = uniform(0.35);
        this.rimPower = uniform(2.5);
        this.rimIntensity = uniform(0.6);
        this.sheenIntensity = uniform(0.9);
        this.sheenExponent = uniform(20);
        this.brightness = uniform(1);

        this.embers = new HaloEmbers(halo, { hot: this.coreColor, warm: this.lineColor, ash: this.deepColor });
        this.surface = { maskOpacity: true, advance: delta => this.embers.advance(delta) };
        Object.assign(this.surface, this.surfaceNode());
    }

    sync({ object, camera }) {
        this.toLocal.multiplyMatrices(camera.matrixWorldInverse, object.matrixWorld).invert();
        this.localEye.setFromMatrixPosition(this.toLocal);
        this.localLight.copy(this.viewLight).transformDirection(this.toLocal);
    }

    // A point of the torus in tube-radius units, so noise sizes follow the tube.
    torusPoint(ring, tube) {
        const reach = this.ringRadius.div(this.tubeRadius).add(cos(tube));
        return vec3(cos(ring).mul(reach), sin(ring).mul(reach), sin(tube));
    }

    // Angles of a local point: around the ring and around the tube (0 = outer equator, +z = up).
    angles(point) {
        const flat = vec3(point.x, point.y, 0);
        const out = flat.length().max(1e-4);
        return {
            ring: atan(point.y, point.x),
            tube: atan(point.z, out.sub(this.ringRadius)),
        };
    }

    // Signed distance-like field of the shell: > 0 is solid, < 0 is dissolved, 0 is a force line.
    field(ring, tube, loop) {
        const band = cos(tube.mul(this.bands).add(ring.mul(this.twist)).sub(loop.mul(this.roll)));
        const drift = vec3(cos(loop), sin(loop).mul(0.7), sin(loop).mul(0.7)).mul(this.morph);
        const point = this.torusPoint(ring.sub(loop.mul(this.ringFlow)), tube).mul(this.noiseScale).add(drift);
        const fine = noise(point.mul(2.13).add(vec3(3.1, -1.7, 5.3)), 0.5)
            .add(noise(point.mul(4.71).add(vec3(-7.3, 2.9, 1.1)), 0.25)).mul(this.detail);
        const ragged = noise(point).add(fine).div(this.detail.mul(0.75).add(1));
        const threshold = this.coverage.mul(-2).add(1).sub(sin(loop.add(0.6)).mul(this.breathing));
        return band.add(ragged.mul(this.noiseAmount)).sub(threshold);
    }

    // Glowing front: a hot thin core, light bleeding into the solid side and a short outer halo.
    lines(distance, solid) {
        const width = this.lineWidth.mul(this.lineEdgeBlur.mul(0.85).add(1));
        const across = distance.div(width);
        const core = exp(across.mul(across).negate());
        const inner = exp(distance.max(0).div(width.mul(this.lineSoftness.mul(3).add(0.5))).negate()).mul(solid);
        const outer = exp(distance.min(0).div(width.mul(this.lineSoftness.mul(0.8).add(0.3)))).mul(solid.oneMinus());
        const glow = core.add(inner.mul(0.45)).add(outer.mul(0.3));
        return {
            color: this.lineColor.mul(glow.mul(this.lineIntensity)).add(this.coreColor.mul(pow(core, 4).mul(this.coreIntensity))),
            amount: glow.mul(this.lineIntensity.min(1)).add(pow(core, 4).mul(this.coreIntensity.min(1))).saturate(),
        };
    }

    surfaceFlakes(angles, loop, frontField, body) {
        const phase = loop.mul(1.95);
        const { ring, tube, field, afterimage, packet } = fieldFlow(phase, {
            lineDensity: this.bands.add(1).min(4),
            flowBend: this.morph.mul(0.28).add(0.79),
            flowTwist: this.twist,
        }, angles);

        // Offset gaps cut the long currents into overlapping pieces without aligning their ends.
        const tear = sin(ring.mul(19).add(tube.mul(3)).sub(phase.mul(1.4))
            .add(sin(ring.mul(7).sub(tube.mul(2))).mul(1.6)));
        const stagger = cos(ring.mul(17).sub(tube.mul(3)).add(phase.mul(0.9))
            .add(sin(ring.mul(5).add(tube)).mul(1.15)));
        const edge = this.flakeBreakup.mul(0.97).sub(1);
        const cut = smoothstep(edge, edge.add(0.52), tear);
        const loose = smoothstep(edge.sub(0.15), edge.add(0.39), stagger);

        const paper = contour(field, 0.18, this.flakeWidth, this.lineEdgeBlur, 1.45);
        const overlap = contour(afterimage, -0.24, this.flakeWidth.mul(0.65), this.lineEdgeBlur, 1.2);
        const hotEdge = contour(field, 0.065, this.flakeWidth.mul(0.23), this.lineEdgeBlur);
        const draft = smoothstep(-0.54, 0.79, packet);
        const burning = smoothstep(-0.55, 0.69, draft.mul(0.93).sub(frontField.abs().mul(0.26)));
        const front = pow(paper, 0.80).mul(cut);
        const loosePaper = overlap.mul(loose).mul(draft.mul(0.33).add(0.31));
        const edgeGlow = hotEdge.mul(cut).mul(burning);
        const flake = front.add(loosePaper).saturate();

        // The centers hold a warm, toasted colour. Narrow edges catch fire as the fronts pass.
        const char = this.deepColor.mul(vec3(0.79, 0.52, 0.48));
        const toasted = mix(char, body.mul(0.68), burning.mul(0.48).add(0.23));
        const heat = edgeGlow.mul(this.lineIntensity.mul(0.34).add(0.55)).add(draft.mul(0.16)).saturate();
        const color = mix(toasted, this.lineColor, heat)
            .add(this.coreColor.mul(edgeGlow.mul(this.coreIntensity).mul(0.52)));
        const opacity = flake.mul(draft.mul(0.41).add(0.63))
            .add(edgeGlow.mul(0.31)).saturate();
        return { color, opacity };
    }

    surfaceNode() {
        const loop = time.mul(this.loopRate);
        const position = positionLocal;
        const center = vec3(position.x, position.y, 0).normalize().mul(this.ringRadius);
        const axis = vec3(position.y.negate(), position.x, 0).normalize();
        const normal = position.sub(center).normalize();
        const toEye = this.eye.sub(position).normalize();
        const facing = normal.dot(toEye).abs();
        const rim = pow(facing.oneMinus(), this.rimPower);

        // Front wall.
        const front = this.angles(position);
        const frontField = this.field(front.ring, front.tube, loop);
        const soft = this.lineWidth.mul(this.lineEdgeBlur.mul(0.57).add(0.18)).add(0.004);
        const frontSolid = smoothstep(soft.negate(), soft, frontField);
        const frontLines = this.lines(frontField, frontSolid);

        const wrap = normal.dot(this.light).add(0.6).div(1.6).saturate();
        const lit = this.ambient.add(wrap.mul(wrap).mul(this.lightIntensity)).saturate();
        // Pearly ramp: shadow side turns rose, the lit side orange, and a broad warm sheen rides on top.
        const half = this.light.add(toEye).normalize();
        const sheen = pow(normal.dot(half).saturate(), this.sheenExponent).mul(this.sheenIntensity);
        const body = mix(this.deepColor, this.bodyColor, lit).add(this.ghostColor.mul(rim.mul(this.rimIntensity)))
            .add(this.sheenColor.mul(sheen));

        // Veins: iso-lines of a slower noise read as the faint structure inside the shell.
        const veinPoint = this.torusPoint(front.ring.sub(loop.mul(this.ringFlow)), front.tube).mul(this.veinScale)
            .add(vec3(sin(loop), cos(loop), 0).mul(this.morph.mul(0.35)));
        // Ridged crests of one noise, faded along their length by a second, read as branching streaks.
        const crest = pow(noise(veinPoint).abs().oneMinus().saturate(), 10);
        const fade = smoothstep(-0.2, 0.5, noise(veinPoint.mul(0.5).add(vec3(4.2, -3.1, 2.7))));
        const vein = crest.mul(fade).mul(this.veinIntensity);

        // Filaments: helical field lines that flow along the ring as travelling pulses.
        const filamentPhase = front.tube.mul(this.filamentCount).add(front.ring.mul(this.filamentTwist))
            .add(noise(veinPoint.mul(0.6)).mul(0.9));
        const filamentWidth = this.filamentWidth.mul(this.lineEdgeBlur.mul(0.45).add(1));
        const filamentLine = exp(cos(filamentPhase).sub(1).div(filamentWidth.mul(filamentWidth).mul(2)));
        const pulse = cos(front.ring.mul(3).sub(loop.mul(this.filamentFlow)).add(front.tube)).mul(0.5).add(0.5);
        const filament = filamentLine.mul(pulse.mul(pulse).mul(0.75).add(0.25)).mul(this.filamentIntensity);

        const structure = this.lineColor.mul(vein.add(filament));
        const ghost = this.ghostColor.mul(rim.mul(0.4).add(0.6));
        const frontShellColor = mix(ghost, body.add(structure), frontSolid).add(frontLines.color);
        const ghostAlpha = this.ghostOpacity.mul(rim.mul(0.7).add(0.3));
        const frontShell = mix(ghostAlpha, this.bodyOpacity, frontSolid)
            .add(frontLines.amount).add(filament.mul(frontSolid.oneMinus()).mul(0.3)).saturate()
            .mul(this.shellFill);
        const frontFlakes = this.surfaceFlakes(front, loop, frontField, body.add(structure));
        const frontUnder = frontShell.mul(frontFlakes.opacity.oneMinus());
        const frontAlpha = frontFlakes.opacity.add(frontUnder);
        const frontLight = frontFlakes.color.mul(frontFlakes.opacity).add(frontShellColor.mul(frontUnder));

        // Back wall: the view ray crosses the tube and lands on the inside of the far side.
        const ray = position.sub(this.eye).normalize();
        const offset = position.sub(center);
        const flatOffset = offset.sub(axis.mul(offset.dot(axis)));
        const flatRay = ray.sub(axis.mul(ray.dot(axis)));
        const a = flatRay.dot(flatRay).max(1e-5);
        const b = flatOffset.dot(flatRay);
        const c = flatOffset.dot(flatOffset).sub(this.tubeRadius.mul(this.tubeRadius));
        // Rays almost along the tube would leave the bent ring long before the straight cylinder.
        const longest = this.ringRadius.mul(this.tubeRadius).sqrt().mul(4);
        const chord = b.negate().add(b.mul(b).sub(a.mul(c)).max(0).sqrt()).div(a).max(0).min(longest);
        const exit = position.add(ray.mul(chord));
        const back = this.angles(exit);
        const backField = this.field(back.ring, back.tube, loop);
        const backSolid = smoothstep(soft.negate(), soft, backField);
        const backLines = this.lines(backField, backSolid);
        const depth = chord.div(this.tubeRadius.mul(2)).saturate();
        const inner = mix(this.innerColor, this.deepColor, depth.mul(0.3)).mul(this.lit(exit, center));
        const backShellColor = mix(ghost.mul(0.6), inner, backSolid).add(backLines.color.mul(this.backLines));
        const backShell = mix(ghostAlpha.mul(0.5), this.innerOpacity, backSolid)
            .add(backLines.amount.mul(this.backLines)).saturate().mul(this.shellFill);
        const backFlakes = this.surfaceFlakes(back, loop, backField, inner);
        const backFlakeAlpha = backFlakes.opacity.mul(this.innerOpacity).mul(this.backLines.mul(0.35).add(0.48).min(1));
        const backUnder = backShell.mul(backFlakeAlpha.oneMinus());
        const backAlpha = backFlakeAlpha.add(backUnder);
        const backLight = backFlakes.color.mul(backFlakeAlpha).add(backShellColor.mul(backUnder));

        // Front over back, with compensation for the halo compositor's extra alpha weighting.
        const through = frontAlpha.oneMinus();
        const alpha = frontAlpha.add(backAlpha.mul(through));
        const coverage = alpha.max(0.10);
        const color = frontLight.add(backLight.mul(through)).div(coverage.mul(coverage)).mul(this.brightness);
        const fadeWidth = this.silhouetteFade.mul(0.60).add(0.05);
        const softSilhouette = mix(1, smoothstep(0.01, fadeWidth, facing), this.silhouetteFade);
        return { color, opacity: alpha.mul(softSilhouette) };
    }

    // The inside of the far wall faces the light that comes through the open side.
    lit(point, center) {
        const inward = center.sub(point).normalize();
        return inward.dot(this.light).mul(0.15).add(0.85);
    }

    deactivate() {
        this.embers.mesh.visible = false;
    }

    refresh(settings, geometry) {
        this.embers.refresh(settings, geometry);
        this.ringRadius.value = geometry.radius;
        this.tubeRadius.value = geometry.tube;
        this.bodyColor.value.set(settings.bodyColor);
        this.deepColor.value.set(settings.deepColor);
        this.innerColor.value.set(settings.innerColor);
        this.ghostColor.value.set(settings.ghostColor);
        this.sheenColor.value.set(settings.sheenColor);
        this.lineColor.value.set(settings.lineColor);
        this.coreColor.value.set(settings.coreColor);

        // Counts stay whole numbers so every pattern closes around the ring and the loop.
        this.bands.value = Math.round(settings.bands);
        this.twist.value = Math.round(settings.twist);
        this.coverage.value = settings.coverage;
        this.lineWidth.value = settings.lineWidth;
        this.lineEdgeBlur.value = settings.lineEdgeBlur;
        this.silhouetteFade.value = settings.silhouetteFade;
        this.flakeWidth.value = settings.flakeWidth;
        this.flakeBreakup.value = settings.flakeBreakup;
        this.shellFill.value = settings.shellFill;
        this.lineSoftness.value = settings.lineSoftness;
        this.lineIntensity.value = settings.lineIntensity;
        this.coreIntensity.value = settings.coreIntensity;
        this.backLines.value = settings.backLines;

        this.loopRate.value = TAU / settings.cycle;
        this.roll.value = Math.round(settings.roll);
        this.ringFlow.value = Math.round(settings.ringFlow);
        this.breathing.value = settings.breathing;
        this.morph.value = settings.morph;

        this.noiseScale.value = settings.noiseScale;
        this.noiseAmount.value = settings.noiseAmount;
        this.detail.value = settings.detail;
        this.veinIntensity.value = settings.veinIntensity;
        this.veinScale.value = settings.veinScale;

        this.filamentCount.value = Math.round(settings.filamentCount);
        this.filamentTwist.value = Math.round(settings.filamentTwist);
        this.filamentWidth.value = settings.filamentWidth;
        this.filamentFlow.value = Math.round(settings.filamentFlow);
        this.filamentIntensity.value = settings.filamentIntensity;

        this.bodyOpacity.value = settings.bodyOpacity;
        this.ghostOpacity.value = settings.ghostOpacity;
        this.innerOpacity.value = settings.innerOpacity;
        this.lightIntensity.value = settings.lightIntensity;
        this.ambient.value = settings.ambient;
        this.rimPower.value = settings.rimPower;
        this.rimIntensity.value = settings.rimIntensity;
        this.sheenIntensity.value = settings.sheenIntensity;
        // Softness 0 is a tight glint, 1 a wide satin glow.
        this.sheenExponent.value = 4 + (1 - settings.sheenSoftness) ** 2 * 120;
        this.brightness.value = settings.brightness;
        const azimuth = settings.lightAzimuth * DEG;
        const elevation = settings.lightElevation * DEG;
        this.viewLight.set(Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation), Math.cos(azimuth) * Math.cos(elevation));
        return this.surface;
    }
}
