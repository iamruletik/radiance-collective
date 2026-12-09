import { Vector2, Color, Matrix4, Vector3 } from 'three/webgpu'
import { color, normalView, smoothstep, step, pow, uniform, positionLocal, screenCoordinate, mix, texture, vec3, vec2, vec4, exp, cos, min } from 'three/tsl'

const TAU = Math.PI * 2;
const WARM_FILL = "#fff6e4";
const DEG = Math.PI / 180;
const VIEW_UP = new Vector3(0, 1, 0);
const VIEW_SIDE = new Vector3(1, 0, 0);

// Studio room around the camera, modelled on three.js RoomEnvironment: a lit grey box
// with emissive panels. Axes follow view space (camera looks down -Z, +Y is up).
const ROOM_MIN = [-16.614, -0.934, -13.579];
const ROOM_MAX = [15.100, 27.372, 15.013];
const ROOM_LIGHT = [0.418, 16.199, 0.3];
const ROOM_LIGHT_POWER = 900;
const ROOM_LIGHT_RANGE = 28;
const ROOM_PANELS = [
    { axis: 0, center: [-16.116, 14.37, 8.208], half: [0.05, 1.214, 1.37], power: 50 },
    { axis: 0, center: [-16.109, 18.021, -8.207], half: [0.05, 1.213, 1.376], power: 50 },
    { axis: 0, center: [14.904, 12.198, -1.832], half: [0.075, 2.133, 3.166], power: 17 },
    { axis: 2, center: [-0.462, 8.89, 14.52], half: [2.19, 2.721, 0.044], power: 43 },
    { axis: 2, center: [3.235, 11.486, -12.541], half: [1.25, 1, 0.05], power: 20 },
    { axis: 1, center: [0, 20, 0], half: [0.5, 0.05, 0.5], power: 100 },
];
const AXES = ["x", "y", "z"];
const RING = Array.from({ length: 6 }, (_, i) => [Math.cos(i * TAU / 6), Math.sin(i * TAU / 6)]);

// Lights are placed around the camera: azimuth 0 sits behind the viewer,
// positive azimuth moves the light to the right and elevation lifts it.
function lightDirection(azimuth, elevation, target) {
    const a = azimuth * DEG;
    const e = elevation * DEG;
    return target.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).normalize();
}

// The streak runs through the light centre. Angle 0 keeps it horizontal on screen.
function streakNormal(light, angle, target) {
    const side = new Vector3().crossVectors(VIEW_UP, light);
    if (side.lengthSq() < 1e-6) side.copy(VIEW_SIDE);
    side.normalize();
    const lift = new Vector3().crossVectors(light, side).normalize();
    const a = angle * DEG;
    return target.copy(lift).multiplyScalar(Math.cos(a)).addScaledVector(side, Math.sin(a)).normalize();
}

// The halo tube is thin next to the ring radius, so each fragment traces its
// cross-section as a straight cylinder around the local ring tangent.
function cylinder(origin, direction, center, axis, radius) {
    const offset = origin.sub(center);
    const flatOffset = offset.sub(axis.mul(offset.dot(axis)));
    const flatDirection = direction.sub(axis.mul(direction.dot(axis)));
    const a = flatDirection.dot(flatDirection).max(1e-5);
    const b = flatOffset.dot(flatDirection);
    const c = flatOffset.dot(flatOffset).sub(radius.mul(radius));
    const disc = b.mul(b).sub(a.mul(c));
    const root = disc.max(0).sqrt();
    return {
        near: b.negate().sub(root).div(a),
        far: b.negate().add(root).div(a),
        halfChord: root.div(a),
    };
}

export default class GlassSurface {
    constructor(backdrop, finish = null, effectScale = 1, interior = null) {
        this.effectScale = effectScale;
        this.backdrop = backdrop;
        this.interior = interior;
        this.finish = finish;
        this.modelView = new Matrix4();
        this.studio = new Matrix4();
        this.view = {
            key: new Vector3(),
            back: new Vector3(),
            keyStreak: new Vector3(),
            backStreak: new Vector3(),
        };
        this.local = {
            eye: new Vector3(),
            key: new Vector3(),
            back: new Vector3(),
            keyStreak: new Vector3(),
            backStreak: new Vector3(),
            up: new Vector3(),
        };
        // View-space lights and the eye are rebuilt in object space for every draw,
        // so the studio stays fixed to the camera while the halo turns.
        const perObject = (value, read) => uniform(value).onObjectUpdate((frame) => {
            this.sync(frame);
            return read();
        });
        this.toLocal = perObject(new Matrix4(), () => this.toLocal.value);
        this.toStudio = perObject(new Matrix4(), () => this.toStudio.value);
        this.toClip = perObject(new Matrix4(), () => this.toClip.value);
        this.eye = perObject(new Vector3(), () => this.local.eye);
        this.keyDirection = perObject(new Vector3(), () => this.local.key);
        this.backDirection = perObject(new Vector3(), () => this.local.back);
        this.keyStreak = perObject(new Vector3(), () => this.local.keyStreak);
        this.backStreak = perObject(new Vector3(), () => this.local.backStreak);
        this.up = perObject(new Vector3(), () => this.local.up);
        this.resolution = uniform(new Vector2(1, 1)).onRenderUpdate(({ renderer }, node) => {
            const target = renderer.getRenderTarget();
            if (target) node.value.set(target.width, target.height);
            else renderer.getDrawingBufferSize(node.value);
        });
        this.pixelRatio = uniform(1).onRenderUpdate(({ renderer }) => renderer.getPixelRatio());

        this.ringRadius = uniform(24);
        this.tubeRadius = uniform(4);
        this.thickness = uniform(0.3);
        this.ior = uniform(1.45);
        this.eta = uniform(1 / 1.45);
        this.dispersion = uniform(0.1);
        this.blur = uniform(0);
        this.seeThrough = uniform(0.3);
        this.frostBlur = uniform(6);
        this.frostSplit = uniform(1.5);
        this.refractionDepth = uniform(2);
        this.refractionScale = uniform(1);
        this.tint = uniform(new Color());
        this.density = uniform(0.6);
        this.reflectionStrength = uniform(1);
        this.transmission = uniform(1);
        this.iridescence = uniform(0);
        this.filmThickness = uniform(0.5);

        this.glowColor = uniform(new Color());
        this.glowHalftone = uniform(new Color());
        this.halftoneSpread = uniform(1);
        this.halftoneDepth = uniform(2);
        this.halftoneMix = uniform(0.85);
        this.glowDensity = uniform(1);
        this.glowContrast = uniform(2);
        this.glowIntensity = uniform(1);
        this.glowSoftness = uniform(0.5);
        this.rimColor = uniform(new Color());
        this.rimPower = uniform(3);
        this.rimIntensity = uniform(0.5);
        this.causticColor = uniform(new Color());
        this.causticFocus = uniform(4);
        this.causticIntensity = uniform(1);

        this.roomBrightness = uniform(1);
        this.panelColor = uniform(new Color());
        this.panelSoftness = uniform(0.04);
        this.keyColor = uniform(new Color());
        this.keyOuter = uniform(0.8);
        this.keyInner = uniform(0.9);
        this.backColor = uniform(new Color());
        this.backOuter = uniform(0.8);
        this.backInner = uniform(0.9);
        this.streakColor = uniform(new Color());
        this.streakIntensity = uniform(2);
        this.streakWidth = uniform(0.05);
        this.streakOuter = uniform(0.5);
        this.streakInner = uniform(0.8);
        this.sparkle = uniform(2);
        this.sparkleSize = uniform(0.001);
        this.ambientTop = uniform(new Color());
        this.ambientBottom = uniform(new Color());

        this.pageSamples = [];
        this.surface = { color: null, backdrop: null, opacity: uniform(1), maskOpacity: true };
        Object.assign(this.surface, this.surfaceNode());
        backdrop?.onTexture((page) => {
            for (const node of this.pageSamples) node.value = page;
        });
    }

    sync({ object, camera }) {
        const { local, view, modelView } = this;
        modelView.multiplyMatrices(camera.matrixWorldInverse, object.matrixWorld);
        this.toLocal.value.copy(modelView).invert();
        this.toStudio.value.multiplyMatrices(this.studio, modelView);
        this.toClip.value.multiplyMatrices(camera.projectionMatrix, modelView);
        const toLocal = this.toLocal.value;
        local.eye.setFromMatrixPosition(toLocal);
        local.key.copy(view.key).transformDirection(toLocal);
        local.back.copy(view.back).transformDirection(toLocal);
        local.keyStreak.copy(view.keyStreak).transformDirection(toLocal);
        local.backStreak.copy(view.backStreak).transformDirection(toLocal);
        local.up.copy(VIEW_UP).transformDirection(toLocal);
    }

    softbox(direction, light, inner, outer, color) {
        const roughness = this.finish?.roughness;
        const start = roughness ? outer.sub(roughness.mul(0.10)) : outer;
        const end = roughness ? inner.sub(roughness.mul(0.024)) : inner;
        return color.mul(smoothstep(start, end, direction.dot(light)));
    }

    streak(direction, light, normal) {
        const roughness = this.finish?.roughness;
        const width = roughness ? this.streakWidth.add(roughness.mul(0.14)) : this.streakWidth;
        const across = direction.dot(normal).div(width);
        const along = smoothstep(this.streakOuter, this.streakInner, direction.dot(light));
        return exp(across.mul(across).negate()).mul(along);
    }

    room(direction) {
        // Exit point of the ray from the room centre and the lit wall it lands on.
        const ray = direction.add(vec3(1e-5));
        const exits = mix(vec3(...ROOM_MIN), vec3(...ROOM_MAX), step(0, ray)).div(ray);
        const distance = min(exits.x, min(exits.y, exits.z));
        const point = ray.mul(distance);
        const onX = step(exits.x, exits.y).mul(step(exits.x, exits.z));
        const onY = step(exits.y, exits.z).mul(onX.oneMinus());
        const wallNormal = vec3(onX, onY, onX.add(onY).oneMinus()).mul(ray.sign().negate());
        const toLight = vec3(...ROOM_LIGHT).sub(point);
        const lightDistance = toLight.length();
        const range = pow(lightDistance.div(ROOM_LIGHT_RANGE), 4).oneMinus().saturate();
        const irradiance = wallNormal.dot(toLight).div(lightDistance).max(0)
            .mul(ROOM_LIGHT_POWER / Math.PI).div(lightDistance.mul(lightDistance)).mul(range.mul(range));
        let radiance = vec3(irradiance.mul(this.roomBrightness));

        const roughness = this.finish?.roughness;
        const softness = roughness ? this.panelSoftness.add(roughness.mul(0.10)) : this.panelSoftness;
        const panel = roughness ? this.panelColor.mul(roughness.mul(0.88).oneMinus()) : this.panelColor;
        for (const { axis, center, half, power } of ROOM_PANELS) {
            const along = ray[AXES[axis]];
            const reach = vec3(...center)[AXES[axis]].div(along);
            const hit = ray.mul(reach);
            const [u, v] = AXES.filter((_, index) => index !== axis);
            const outside = vec2(
                hit[u].sub(center[AXES.indexOf(u)]).abs().sub(half[AXES.indexOf(u)]),
                hit[v].sub(center[AXES.indexOf(v)]).abs().sub(half[AXES.indexOf(v)]),
            ).max(0).length();
            const edge = reach.mul(softness).add(1e-3);
            const lit = smoothstep(0, edge, outside).oneMinus().mul(step(0, reach)).mul(step(reach, distance.add(0.5)));
            radiance = radiance.add(panel.mul(lit.mul(power)));
        }
        return radiance;
    }

    environment(direction) {
        const studio = this.toStudio.mul(vec4(direction, 0)).xyz.normalize();
        const height = smoothstep(-1, 1, direction.dot(this.up));
        const ambient = mix(this.ambientBottom, this.ambientTop, height);
        const key = this.softbox(direction, this.keyDirection, this.keyInner, this.keyOuter, this.keyColor);
        const back = this.softbox(direction, this.backDirection, this.backInner, this.backOuter, this.backColor);
        const roughness = this.finish?.roughness;
        const sharpness = roughness ? roughness.mul(0.84).oneMinus() : 1;
        const streaks = this.streak(direction, this.keyDirection, this.keyStreak)
            .add(this.streak(direction, this.backDirection, this.backStreak).mul(0.7))
            .mul(this.streakIntensity);
        const glint = exp(direction.dot(this.keyDirection).sub(1).div(this.sparkleSize)).mul(this.sparkle);
        return this.room(studio).add(ambient).add(key).add(back).add(this.streakColor.mul(streaks.add(glint).mul(sharpness)));
    }

    pageSample(uv) {
        const crop = this.backdrop.cropUV;
        const node = texture(this.backdrop.texture, uv.clamp(crop.xy, crop.zw));
        this.pageSamples.push(node);
        return node;
    }

    // WebGL content over the redrawn page, the same stack the viewer sees behind the halo.
    backdropSample(uv) {
        const scene = texture(this.backdrop.target.texture, uv);
        return scene.rgb.add(this.pageSample(uv).rgb.mul(scene.a.oneMinus()));
    }

    blurredBackdrop(uv, blur = this.blur) {
        if (!this.backdrop) return color(WARM_FILL);
        const radius = vec2(blur.mul(this.pixelRatio).mul(this.effectScale)).div(this.resolution);
        let blurredColor = this.backdropSample(uv).mul(0.28);
        for (const [x, y] of RING) blurredColor = blurredColor.add(this.backdropSample(uv.add(radius.mul(vec2(x, y)))).mul(0.12));
        return blurredColor;
    }

    surfaceNode() {
        const ringRadius = this.ringRadius;
        const outerRadius = this.tubeRadius;
        const innerRadius = outerRadius.mul(this.thickness.oneMinus());
        const maxPath = ringRadius.mul(outerRadius).sqrt().mul(4);

        const position = positionLocal;
        const center = vec3(position.x, position.y, 0).normalize().mul(ringRadius);
        const axis = vec3(position.y.negate(), position.x, 0).normalize();
        const radial = (point) => {
            const offset = point.sub(center);
            return offset.sub(axis.mul(offset.dot(axis))).normalize();
        };
        // Colored glass filter: thin glass stays clear, more glass tints toward the main color
        // and the densest parts fall into the halftone color.
        const absorb = (path) => {
            const amount = exp(path.div(outerRadius).mul(this.density).negate()).oneMinus();
            const halftone = pow(amount, this.halftoneDepth);
            return mix(mix(vec3(1), this.tint, amount), this.glowHalftone, halftone.mul(this.halftoneMix));
        };
        const flipped = (direction, normal) => direction.refract(normal, this.ior);
        const reflectedOrRefracted = (refracted, reflected) => {
            const total = step(0.5, refracted.length()).oneMinus();
            return { direction: mix(refracted, reflected, total).normalize(), total };
        };

        const view = position.sub(this.eye).normalize();
        const roughness = this.finish?.roughness;
        const reliefNormal = normalView.transformDirection(this.toLocal).normalize();
        const surfaceNormal = this.finish ? this.finish.normal(radial(position), reliefNormal) : reliefNormal;
        const normal = surfaceNormal.faceForward(view, surfaceNormal);
        const facing = view.dot(normal).negate().saturate();
        const baseReflectance = pow(this.ior.sub(1).div(this.ior.add(1)), 2);
        const schlick = (cosine) => baseReflectance.add(baseReflectance.oneMinus().mul(pow(cosine.oneMinus(), 5)));
        const fresnel = schlick(facing);

        // Entry through the outer wall.
        const inside = view.refract(normal, this.eta).normalize();

        // Path A: through the front wall, across the hollow core and out of the back wall.
        const core = cylinder(position, inside, center, axis, innerRadius);
        const frontPath = core.near.max(0).min(maxPath);
        const coreEntry = position.add(inside.mul(frontPath));
        const coreNormal = radial(coreEntry);
        const intoCore = reflectedOrRefracted(flipped(inside, coreNormal), inside.reflect(coreNormal));
        const coreFresnel = schlick(inside.dot(coreNormal).negate().saturate());
        const hollow = cylinder(coreEntry, intoCore.direction, center, axis, innerRadius);
        const coreExit = coreEntry.add(intoCore.direction.mul(hollow.far.max(0).min(maxPath)));
        const backNormal = radial(coreExit);
        const backWall = intoCore.direction.refract(backNormal.negate(), this.eta).normalize();
        const outer = cylinder(coreExit, backWall, center, axis, outerRadius);
        const backPath = outer.far.max(0).min(maxPath);
        const backExit = coreExit.add(backWall.mul(backPath));
        const backOut = radial(backExit);
        const throughCore = reflectedOrRefracted(flipped(backWall, backOut.negate()), backWall.reflect(backOut.negate()));
        const corePath = frontPath.add(backPath).add(throughCore.total.mul(outerRadius).mul(0.6));
        // A wide blend across the inner contour keeps the inner glow soft.
        const blendWidth = outerRadius.mul(this.glowSoftness.mul(0.4).add(0.02));
        const coreHit = smoothstep(0, blendWidth, core.halfChord)
            .mul(step(0, core.near)).mul(intoCore.total.oneMinus());

        // Path B: grazing rays never reach the hollow core and stay inside the wall.
        const wall = cylinder(position, inside, center, axis, outerRadius);
        const wallPath = wall.far.max(0).min(maxPath);
        const wallExit = position.add(inside.mul(wallPath));
        const wallOut = radial(wallExit);
        const throughWall = reflectedOrRefracted(flipped(inside, wallOut.negate()), inside.reflect(wallOut.negate()));
        const glassPath = mix(wallPath.add(throughWall.total.mul(outerRadius).mul(0.6)), corePath, coreHit);
        const exit = mix(throughWall.direction, throughCore.direction, coreHit).normalize();
        const exitPoint = mix(wallExit, backExit, coreHit);

        // Screen-space refraction: the page behind is assumed a set depth past the exit point.
        const project = (point) => {
            const clip = this.toClip.mul(vec4(point, 1));
            return clip.xy.div(clip.w);
        };
        const here = project(position);
        const screenUV = screenCoordinate.div(this.resolution);
        // The matte finish diffuses the ray and shortens its apparent travel behind the glass.
        const depth = outerRadius.mul(this.refractionDepth).mul(roughness ? roughness.mul(0.72).oneMinus() : 1);
        const spread = exit.sub(view).mul(this.dispersion).mul(roughness ? roughness.mul(0.78).oneMinus() : 1);
        const lensBlur = roughness ? this.blur.add(roughness.mul(18)) : this.blur;
        const refracted = (direction) => screenUV.add(
            project(exitPoint.add(direction.normalize().mul(depth))).sub(here).mul(vec2(0.5, -0.5)).mul(this.refractionScale),
        );
        const lens = vec3(
            this.blurredBackdrop(refracted(exit.add(spread)), lensBlur).x,
            this.blurredBackdrop(refracted(exit), lensBlur).y,
            this.blurredBackdrop(refracted(exit.sub(spread)), lensBlur).z,
        );
        // Frosted see-through: the page right behind the glass, softened and split into
        // color fringes along the surface slope, independent of the lens settings.
        const slope = normalView.xy.mul(vec2(1, -1));
        const frostBlur = roughness ? this.frostBlur.add(roughness.mul(24)) : this.frostBlur;
        const frostSplit = this.frostSplit.mul(roughness ? roughness.mul(0.68).oneMinus() : 1);
        const split = slope.mul(frostSplit.mul(this.pixelRatio).mul(this.effectScale)).div(this.resolution).mul(this.refractionScale);
        const frost = vec3(
            this.blurredBackdrop(screenUV.add(split), frostBlur).x,
            this.blurredBackdrop(screenUV, frostBlur).y,
            this.blurredBackdrop(screenUV.sub(split), frostBlur).z,
        );
        const behind = mix(lens, frost, this.seeThrough);
        const transmittance = absorb(glassPath);
        const backdrop = behind.mul(transmittance).mul(fresnel.oneMinus())
            .mul(mix(1, coreFresnel.oneMinus(), coreHit)).mul(this.transmission);

        const film = cos(this.filmThickness.mul(facing).mul(2).add(vec3(0, 0.33, 0.67)).mul(TAU)).mul(0.5).add(0.5);
        const filmTint = mix(vec3(1), film.mul(1.6), this.iridescence);
        const reflection = this.environment(view.reflect(normal)).mul(fresnel).mul(filmTint).mul(this.reflectionStrength);
        const innerReflection = this.environment(inside.reflect(coreNormal))
            .mul(coreFresnel).mul(absorb(frontPath.mul(2))).mul(fresnel.oneMinus())
            .mul(coreHit).mul(this.reflectionStrength);

        const thickness = glassPath.div(outerRadius);
        const glowBase = exp(thickness.mul(this.glowDensity).negate()).oneMinus();
        // The halftone glow spreads further into the body; the main color stays on the densest edges.
        const glowAmount = pow(glowBase, this.glowContrast);
        const halftoneAmount = pow(glowBase, this.glowContrast.div(this.halftoneSpread));
        const glow = this.glowHalftone.mul(halftoneAmount.mul(glowAmount.oneMinus()))
            .add(this.glowColor.mul(glowAmount)).mul(this.glowIntensity);
        const rim = this.rimColor.mul(pow(facing.oneMinus(), this.rimPower)).mul(this.rimIntensity);
        const focus = pow(backNormal.dot(this.keyDirection.negate()).saturate(), this.causticFocus);
        const caustic = this.causticColor.mul(focus).mul(absorb(frontPath)).mul(fresnel.oneMinus())
            .mul(coreHit).mul(this.causticIntensity);

        const reflections = reflection.add(innerReflection);
        if (this.interior) {
            const fluid = this.interior.sample(position, facing, coreEntry, coreExit, coreHit, ringRadius, outerRadius);
            return {
                color: reflections.add(glow).add(rim.mul(fluid.rimTint)).add(caustic).add(fluid.color),
                backdrop: backdrop.mul(fluid.transmission)
            };
        }
        if (!this.finish) return { color: reflections.add(glow).add(rim).add(caustic), backdrop };

        const matte = this.finish.scatter(this, normal, view.negate(), facing, thickness, transmittance);
        // Compress bright reflections without washing out their hue or the diffuse body.
        const reflectionPeak = reflections.r.max(reflections.g).max(reflections.b);
        const softReflections = reflections.div(reflectionPeak.mul(roughness).mul(1.20).add(1))
            .mul(matte.coverage.mul(0.75).oneMinus());
        return {
            color: softReflections.add(caustic.mul(roughness.mul(0.79).oneMinus()))
                .add(glow).add(rim).add(matte.color),
            backdrop: backdrop.mul(matte.coverage.oneMinus()),
        };
    }

    refresh(settings, geometry) {
        this.finish?.refresh(settings);
        this.ringRadius.value = geometry.radius;
        this.tubeRadius.value = geometry.tube;
        this.thickness.value = settings.wallThickness;
        this.ior.value = settings.ior;
        this.eta.value = 1 / settings.ior;
        this.dispersion.value = settings.dispersion;
        this.blur.value = settings.blur;
        this.seeThrough.value = settings.seeThrough;
        this.frostBlur.value = settings.frostBlur;
        this.frostSplit.value = settings.frostSplit;
        this.refractionDepth.value = settings.refractionDepth;
        this.refractionScale.value = settings.refractionScale;
        this.tint.value.set(settings.tintColor);
        this.density.value = settings.tintDensity;
        this.reflectionStrength.value = settings.reflectionStrength;
        this.transmission.value = settings.transmission;
        this.iridescence.value = settings.iridescence;
        this.filmThickness.value = settings.filmThickness;

        this.glowColor.value.set(settings.glowColor);
        this.glowHalftone.value.set(settings.glowHalftone);
        this.halftoneSpread.value = settings.halftoneSpread;
        this.halftoneDepth.value = 4 / settings.halftoneSpread;
        this.halftoneMix.value = settings.halftoneMix;
        this.glowDensity.value = settings.glowDensity;
        this.glowContrast.value = settings.glowContrast;
        this.glowIntensity.value = settings.glowIntensity;
        this.glowSoftness.value = settings.glowSoftness;
        this.rimColor.value.set(settings.rimColor);
        this.rimPower.value = settings.rimPower;
        this.rimIntensity.value = settings.rimIntensity;
        this.causticColor.value.set(settings.causticColor);
        this.causticFocus.value = settings.causticFocus;
        this.causticIntensity.value = settings.causticIntensity;

        this.roomBrightness.value = settings.roomBrightness;
        this.panelColor.value.set(settings.panelColor).multiplyScalar(settings.panelIntensity);
        this.panelSoftness.value = settings.panelSoftness;
        this.studio.makeRotationX(settings.studioPitch * DEG)
            .premultiply(new Matrix4().makeRotationY(settings.studioYaw * DEG));

        const { view } = this;
        lightDirection(settings.keyAzimuth, settings.keyElevation, view.key);
        lightDirection(settings.backAzimuth, settings.backElevation, view.back);
        streakNormal(view.key, settings.streakAngle, view.keyStreak);
        streakNormal(view.back, settings.streakAngle + 90, view.backStreak);
        this.keyColor.value.set(settings.keyColor).multiplyScalar(settings.keyIntensity);
        this.keyOuter.value = Math.cos(settings.keySize);
        this.keyInner.value = Math.cos(settings.keySize * (1 - settings.keySoftness * 0.95));
        this.backColor.value.set(settings.backColor).multiplyScalar(settings.backIntensity);
        this.backOuter.value = Math.cos(settings.backSize);
        this.backInner.value = Math.cos(settings.backSize * (1 - settings.backSoftness * 0.95));
        this.streakColor.value.set(settings.streakColor);
        this.streakIntensity.value = settings.streakIntensity;
        this.streakWidth.value = settings.streakWidth;
        this.streakOuter.value = Math.cos(settings.streakLength);
        this.streakInner.value = Math.cos(settings.streakLength * 0.55);
        this.sparkle.value = settings.sparkle;
        this.sparkleSize.value = settings.sparkleSize ** 2;
        this.ambientTop.value.set(settings.ambientTop).multiplyScalar(settings.ambientIntensity);
        this.ambientBottom.value.set(settings.ambientBottom).multiplyScalar(settings.ambientIntensity);
        return this.surface;
    }
}
