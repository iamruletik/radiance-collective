import {
    A as normalView,
    At as Vector2,
    B as smoothstep,
    G as time,
    H as step,
    I as pow,
    K as uniform,
    P as positionLocal,
    R as screenCoordinate,
    T as mix,
    U as texture,
    X as vec3,
    Y as vec2,
    Z as vec4,
    _ as floor,
    c as abs,
    ct as Color,
    h as exp,
    ht as Matrix4,
    jt as Vector3,
    v as fract,
} from "./three.tsl-DzeAb1E3.js";

// Painted glass: the hollow-glass optics of 08 (refraction of the page, glow by glass
// thickness, caustic focus, inner and outer reflections, rim), but every tone is taken
// from one airbrushed palette (shadow → body → light → highlight) instead of a lit studio.
// The ray tracing mirrors GlassSurface.js and is kept separate so both presets tune alone.

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const VIEW_UP = new Vector3(0, 1, 0);
const VIEW_SIDE = new Vector3(1, 0, 0);
const RING = Array.from({ length: 6 }, (_, i) => [Math.cos(i * TAU / 6), Math.sin(i * TAU / 6)]);

// Lights are placed around the camera: azimuth 0 sits behind the viewer,
// positive azimuth moves the light to the right and elevation lifts it.
function lightDirection(azimuth, elevation, target) {
    const a = azimuth * DEG;
    const e = elevation * DEG;
    return target.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).normalize();
}

// Unit vectors across a light direction: `side` is horizontal on screen, `lift` vertical.
function lightFrame(light, side, lift) {
    side.crossVectors(VIEW_UP, light);
    if (side.lengthSq() < 1e-6) side.copy(VIEW_SIDE);
    side.normalize();
    lift.crossVectors(light, side).normalize();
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

// Hash without sine (Dave Hoskins): no banding at large pixel coordinates.
function hash(p) {
    const p3 = fract(vec3(p.x, p.y, p.x).mul(0.1031));
    const q = p3.add(p3.dot(p3.yzx.add(33.33)));
    return fract(q.x.add(q.y).mul(q.z));
}

// Opaque paint laid over the color; amounts above 1 keep adding light for the bloom.
function paintOver(base, color, amount) {
    return mix(base, color, amount.min(1)).add(color.mul(amount.sub(1).max(0)));
}

export default class PaintedSurface {
    constructor(backdrop) {
        this.backdrop = backdrop;
        this.modelView = new Matrix4();
        this.view = {
            key: new Vector3(), keySide: new Vector3(), keyLift: new Vector3(), streak: new Vector3(),
            spot: new Vector3(), glint: new Vector3(), glintSide: new Vector3(), glintLift: new Vector3(),
        };
        this.local = {
            eye: new Vector3(), up: new Vector3(),
            key: new Vector3(), streak: new Vector3(), spot: new Vector3(),
            glint: new Vector3(), glintSide: new Vector3(), glintLift: new Vector3(),
        };
        // View-space lights and the eye are rebuilt in object space for every draw,
        // so the painted light stays fixed to the camera while the halo turns.
        const perObject = (value, read) => uniform(value).onObjectUpdate((frame) => {
            this.sync(frame);
            return read();
        });
        this.toLocal = perObject(new Matrix4(), () => this.toLocal.value);
        this.toClip = perObject(new Matrix4(), () => this.toClip.value);
        this.eye = perObject(new Vector3(), () => this.local.eye);
        this.up = perObject(new Vector3(), () => this.local.up);
        this.keyDirection = perObject(new Vector3(), () => this.local.key);
        this.streakNormal = perObject(new Vector3(), () => this.local.streak);
        this.spotDirection = perObject(new Vector3(), () => this.local.spot);
        this.glintDirection = perObject(new Vector3(), () => this.local.glint);
        this.glintSide = perObject(new Vector3(), () => this.local.glintSide);
        this.glintLift = perObject(new Vector3(), () => this.local.glintLift);
        this.resolution = uniform(new Vector2(1, 1)).onRenderUpdate(({ renderer }, node) => {
            const target = renderer.getRenderTarget();
            if (target) node.value.set(target.width, target.height);
            else renderer.getDrawingBufferSize(node.value);
        });
        this.pixelRatio = uniform(1).onRenderUpdate(({ renderer }) => renderer.getPixelRatio());

        // Palette and gradient.
        this.shadowColor = uniform(new Color());
        this.bodyColor = uniform(new Color());
        this.lightColor = uniform(new Color());
        this.highlightColor = uniform(new Color());
        this.brightness = uniform(1);
        this.midpoint = uniform(0.45);
        this.softness = uniform(0.5);
        this.lightSpread = uniform(0.4);
        this.steps = uniform(0);
        this.stepSoftness = uniform(0.3);

        // Glass.
        this.ringRadius = uniform(24);
        this.tubeRadius = uniform(4);
        this.thickness = uniform(0.4);
        this.ior = uniform(1.45);
        this.eta = uniform(1 / 1.45);
        this.refractionDepth = uniform(3);
        this.blur = uniform(2);
        this.seeThrough = uniform(0.3);
        this.frostBlur = uniform(6);
        this.tint = uniform(0.3);
        this.transmission = uniform(1);

        // Body glow and caustic.
        this.glowDensity = uniform(1.2);
        this.glowContrast = uniform(1.6);
        this.glowIntensity = uniform(1.2);
        this.glowOpacity = uniform(0.85);
        this.lightShaping = uniform(0.5);
        this.causticIntensity = uniform(1.2);
        this.causticSize = uniform(0.55);

        // Reflections.
        this.reflectionStrength = uniform(1);
        this.gloss = uniform(0.15);
        this.skyIntensity = uniform(0.4);
        this.highlightSize = uniform(0.35);
        this.highlightIntensity = uniform(1);
        this.streakIntensity = uniform(1.2);
        this.streakWidth = uniform(0.05);
        this.streakOuter = uniform(0.5);
        this.streakInner = uniform(0.8);
        this.horizonStrength = uniform(0.6);
        this.horizonHeight = uniform(-0.15);
        this.horizonWidth = uniform(0.25);
        this.innerReflection = uniform(1);

        // Rim, bevel, glint and grain.
        this.rimColor = uniform(new Color());
        this.rimGlow = uniform(0.2);
        this.rimPower = uniform(4);
        this.rimWidth = uniform(0.12);
        this.rimSoftness = uniform(0.5);
        this.rimIntensity = uniform(1);
        this.rimLightBias = uniform(0.3);
        this.bevelShine = uniform(1.2);
        this.glintColor = uniform(new Color());
        this.glintIntensity = uniform(1.5);
        this.glintSize = uniform(0.05);
        this.glintRays = uniform(2);
        this.grainAmount = uniform(0.08);
        this.grainSize = uniform(1);
        this.grainSpeed = uniform(24);

        this.pageSamples = [];
        this.surface = { color: null, backdrop: null, opacity: uniform(1), maskOpacity: true };
        Object.assign(this.surface, this.surfaceNode());
        backdrop.onTexture((page) => {
            for (const node of this.pageSamples) node.value = page;
        });
    }

    sync({ object, camera }) {
        const { local, view, modelView } = this;
        modelView.multiplyMatrices(camera.matrixWorldInverse, object.matrixWorld);
        this.toLocal.value.copy(modelView).invert();
        this.toClip.value.multiplyMatrices(camera.projectionMatrix, modelView);
        const toLocal = this.toLocal.value;
        local.eye.setFromMatrixPosition(toLocal);
        local.up.copy(VIEW_UP).transformDirection(toLocal);
        for (const key of ["key", "streak", "spot", "glint", "glintSide", "glintLift"]) {
            local[key].copy(view[key]).transformDirection(toLocal);
        }
    }

    // Soft toon bands over any 0..1 tone; 0 steps keeps the gradient smooth.
    toon(tone) {
        const bands = this.steps.max(1);
        const scaled = tone.mul(bands);
        const edge = this.stepSoftness.mul(0.5).max(0.005);
        const posterised = floor(scaled).add(smoothstep(edge.oneMinus().sub(0.5), edge.add(0.5), fract(scaled))).div(bands);
        return mix(tone, posterised, step(0.5, this.steps));
    }

    // The palette ramp: shadow → body around the midpoint, body → light toward the top.
    ramp(tone) {
        const low = this.midpoint.sub(this.softness.mul(0.5)).max(0);
        const high = this.midpoint.add(this.softness.mul(0.5)).min(0.98);
        const body = smoothstep(low, high.max(low.add(1e-3)), tone);
        const light = smoothstep(high, 1, tone).mul(this.lightSpread).min(1);
        return mix(mix(this.shadowColor, this.bodyColor, body), this.lightColor, light);
    }

    // Airbrushed spot: a gaussian around a direction, posterised with the rest.
    blob(cosine, size) {
        return this.toon(exp(cosine.sub(1).div(size.mul(size).mul(0.5).max(1e-4))));
    }

    // Spot color like an airbrush pass: saturated body green on the fringe,
    // light green further in and a white core.
    airbrush(amount) {
        const green = mix(this.bodyColor, this.lightColor, smoothstep(0.25, 0.65, amount));
        return mix(green, this.highlightColor, smoothstep(0.6, 0.95, amount)).mul(amount.mul(2.2).min(1));
    }

    // Painted surroundings seen in reflections: a dark-to-green sky with a dark horizon
    // band, one airbrushed key spot and a thin white streak through it.
    environment(direction) {
        const height = direction.dot(this.up);
        const sky = mix(mix(this.shadowColor, this.bodyColor, smoothstep(-0.5, 0.3, height)),
            this.lightColor, smoothstep(0.3, 1, height).mul(0.6));
        const band = smoothstep(0, this.horizonWidth.max(1e-3), abs(height.sub(this.horizonHeight))).oneMinus();
        const surroundings = sky.mul(band.mul(this.horizonStrength).oneMinus()).mul(this.skyIntensity);
        const key = this.blob(direction.dot(this.keyDirection), this.highlightSize);
        const across = direction.dot(this.streakNormal).div(this.streakWidth);
        const along = smoothstep(this.streakOuter, this.streakInner, direction.dot(this.keyDirection));
        const streak = exp(across.mul(across).negate()).mul(along).mul(this.streakIntensity);
        return surroundings.add(this.airbrush(key).mul(this.highlightIntensity)).add(this.highlightColor.mul(streak));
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

    blurredBackdrop(uv, blur) {
        const radius = vec2(blur.mul(this.pixelRatio)).div(this.resolution);
        let color = this.backdropSample(uv).mul(0.28);
        for (const [x, y] of RING) color = color.add(this.backdropSample(uv.add(radius.mul(vec2(x, y)))).mul(0.12));
        return color;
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
        const flipped = (direction, normal) => direction.refract(normal, this.ior);
        const reflectedOrRefracted = (refracted, reflected) => {
            const total = step(0.5, refracted.length()).oneMinus();
            return { direction: mix(refracted, reflected, total).normalize(), total };
        };

        const view = position.sub(this.eye).normalize();
        const surfaceNormal = normalView.transformDirection(this.toLocal).normalize();
        const normal = surfaceNormal.faceForward(view, surfaceNormal);
        // Torus normal without the dent relief: keeps the contour line continuous.
        const shape = radial(position);
        const facing = view.dot(normal).negate().saturate();
        const shapeFacing = view.dot(shape).negate().saturate();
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
        const blendWidth = outerRadius.mul(0.26);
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
        const exitNormal = mix(wallOut, backOut, coreHit);

        // Body glow: thick glass (bevels, grazing walls) fills with the palette, thin glass
        // stays clear. The key light shapes it so the lit side of the tube reads fuller.
        const wrap = normal.dot(this.keyDirection).mul(0.5).add(0.5);
        const shaping = mix(1, wrap.mul(1.6), this.lightShaping);
        const amount = exp(glassPath.div(outerRadius).mul(this.glowDensity).negate()).oneMinus();
        const fill = this.toon(pow(amount.mul(shaping).min(1), this.glowContrast));
        const glow = this.ramp(fill).mul(fill.mul(2).min(1)).mul(this.glowIntensity);
        const cover = fill.mul(this.glowOpacity).min(1);

        // Screen-space refraction: the page behind is assumed a set depth past the exit point.
        const project = (point) => {
            const clip = this.toClip.mul(vec4(point, 1));
            return clip.xy.div(clip.w);
        };
        const here = project(position);
        const screenUV = screenCoordinate.div(this.resolution);
        const depth = outerRadius.mul(this.refractionDepth);
        const lensUV = screenUV.add(project(exitPoint.add(exit.mul(depth))).sub(here).mul(vec2(0.5, -0.5)));
        const behind = mix(this.blurredBackdrop(lensUV, this.blur), this.blurredBackdrop(screenUV, this.frostBlur), this.seeThrough);
        // Colored glass: thin glass filters the page toward the body green, thick glass
        // toward the shadow color. Barely visible on dark pages, it keeps light pages green.
        const tinted = mix(vec3(1), mix(this.bodyColor, this.shadowColor, fill), this.tint);
        const backdrop = behind.mul(tinted).mul(cover.oneMinus()).mul(fresnel.oneMinus())
            .mul(mix(1, coreFresnel.oneMinus(), coreHit)).mul(this.transmission);

        // Caustic: light from the spot direction focuses on the far wall into one big
        // airbrushed spot, white in the middle with a green fringe.
        const focus = this.blob(exitNormal.dot(this.spotDirection.negate()), this.causticSize);
        const caustic = this.airbrush(focus).mul(fresnel.oneMinus()).mul(this.causticIntensity);

        // Reflections of the painted surroundings, outside and on the hollow core.
        const reflectance = mix(fresnel, 1, this.gloss);
        const reflected = view.reflect(normal);
        const reflection = this.environment(reflected).mul(reflectance).mul(this.reflectionStrength);
        const innerReflection = this.environment(inside.reflect(coreNormal))
            .mul(coreFresnel).mul(fresnel.oneMinus()).mul(coreHit).mul(this.innerReflection);

        let color = glow.add(caustic).add(reflection).add(innerReflection);

        // Bevel shine: relief walls tilted toward the light catch a thin painted line.
        const tilt = normal.sub(shape);
        const bevel = smoothstep(0.07, 0.25, tilt.length()).mul(smoothstep(0.03, 0.25, tilt.dot(this.keyDirection)));
        color = paintOver(color, this.highlightColor, bevel.mul(this.bevelShine));

        // Rim: a soft fresnel glow plus a thin contour line, brighter on the lit side.
        const rimInner = this.rimWidth.mul(this.rimSoftness.max(0.05).oneMinus());
        const rimLine = smoothstep(rimInner, this.rimWidth.max(rimInner.add(1e-3)), shapeFacing).oneMinus();
        const rimLit = mix(1, smoothstep(-0.3, 0.6, shape.dot(this.keyDirection)), this.rimLightBias);
        color = paintOver(color, this.rimColor, rimLine.mul(rimLit).mul(this.rimIntensity))
            .add(this.rimColor.mul(pow(shapeFacing.oneMinus(), this.rimPower)).mul(this.rimGlow));

        // Star glint: a tight core plus two crossed rays around its own light direction.
        const x = reflected.dot(this.glintSide);
        const y = reflected.dot(this.glintLift);
        const size = this.glintSize.max(1e-3);
        const thin = size.mul(0.18);
        const reach = size.mul(this.glintRays).mul(3).max(1e-4);
        const starCore = exp(x.mul(x).add(y.mul(y)).div(size.mul(size)).negate());
        const rays = exp(x.mul(x).div(thin.mul(thin)).add(abs(y).div(reach)).negate())
            .add(exp(y.mul(y).div(thin.mul(thin)).add(abs(x).div(reach)).negate()))
            .mul(step(1e-3, this.glintRays));
        const glint = starCore.add(rays.mul(0.8))
            .mul(smoothstep(0.5, 0.9, reflected.dot(this.glintDirection))).mul(this.glintIntensity);
        color = color.add(this.glintColor.mul(glint)).mul(this.brightness);

        // Film grain in screen pixels over the glass and what it shows, re-rolled
        // `grainSpeed` times per second (0 = still).
        const cell = floor(screenCoordinate.div(this.grainSize.mul(this.pixelRatio).max(0.5)));
        const frame = floor(time.mul(this.grainSpeed));
        const seed = fract(frame.mul(0.6180339)).mul(997);
        const p = cell.add(vec2(seed, seed.mul(1.37)));
        const grain = hash(p).add(hash(p.add(vec2(57.3, 11.9)))).sub(1).mul(this.grainAmount);
        return {
            color: color.mul(grain.add(1)).add(grain.mul(0.04)).max(0),
            backdrop: backdrop.mul(grain.add(1)).max(0),
        };
    }

    refresh(settings, geometry) {
        this.shadowColor.value.set(settings.shadowColor);
        this.bodyColor.value.set(settings.bodyColor);
        this.lightColor.value.set(settings.lightColor);
        this.highlightColor.value.set(settings.highlightColor);
        this.brightness.value = settings.brightness;
        this.midpoint.value = settings.terminator;
        this.softness.value = settings.softness;
        this.lightSpread.value = settings.lightSpread;
        this.steps.value = settings.toonSteps;
        this.stepSoftness.value = settings.toonSoftness;

        this.ringRadius.value = geometry.radius;
        this.tubeRadius.value = geometry.tube;
        this.thickness.value = settings.wallThickness;
        this.ior.value = settings.ior;
        this.eta.value = 1 / settings.ior;
        this.refractionDepth.value = settings.refractionDepth;
        this.blur.value = settings.blur;
        this.seeThrough.value = settings.seeThrough;
        this.frostBlur.value = settings.frostBlur;
        this.tint.value = settings.tint;
        this.transmission.value = settings.transmission;

        this.glowDensity.value = settings.glowDensity;
        this.glowContrast.value = settings.glowContrast;
        this.glowIntensity.value = settings.glowIntensity;
        this.glowOpacity.value = settings.glowOpacity;
        this.lightShaping.value = settings.lightShaping;
        this.causticIntensity.value = settings.causticIntensity;
        this.causticSize.value = settings.causticSize;

        const { view } = this;
        lightDirection(settings.spotAzimuth, settings.spotElevation, view.spot);
        lightDirection(settings.lightAzimuth, settings.lightElevation, view.key);
        lightFrame(view.key, view.keySide, view.keyLift);
        const streakAngle = settings.streakAngle * DEG;
        view.streak.copy(view.keyLift).multiplyScalar(Math.cos(streakAngle))
            .addScaledVector(view.keySide, Math.sin(streakAngle)).normalize();
        this.reflectionStrength.value = settings.reflectionStrength;
        this.gloss.value = settings.gloss;
        this.skyIntensity.value = settings.skyIntensity;
        this.highlightSize.value = settings.highlightSize;
        this.highlightIntensity.value = settings.highlightIntensity;
        this.streakIntensity.value = settings.streakIntensity;
        this.streakWidth.value = settings.streakWidth;
        this.streakOuter.value = Math.cos(settings.streakLength);
        this.streakInner.value = Math.cos(settings.streakLength * 0.55);
        this.horizonStrength.value = settings.horizonStrength;
        this.horizonHeight.value = settings.horizonHeight;
        this.horizonWidth.value = settings.horizonWidth;
        this.innerReflection.value = settings.innerReflection;

        this.rimColor.value.set(settings.rimColor);
        this.rimGlow.value = settings.rimGlow;
        this.rimPower.value = settings.rimPower;
        this.rimWidth.value = settings.rimWidth;
        this.rimSoftness.value = settings.rimSoftness;
        this.rimIntensity.value = settings.rimIntensity;
        this.rimLightBias.value = settings.rimLightBias;
        this.bevelShine.value = settings.bevelShine;

        lightDirection(settings.glintAzimuth, settings.glintElevation, view.glint);
        lightFrame(view.glint, view.glintSide, view.glintLift);
        this.glintColor.value.set(settings.glintColor);
        this.glintIntensity.value = settings.glintIntensity;
        this.glintSize.value = settings.glintSize;
        this.glintRays.value = settings.glintRays;

        this.grainAmount.value = settings.grainAmount;
        this.grainSize.value = settings.grainSize;
        this.grainSpeed.value = settings.grainSpeed;
        return this.surface;
    }
}
