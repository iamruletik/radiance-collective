import {
    B as smoothstep,
    D as noise,
    K as uniform,
    P as positionLocal,
    R as screenCoordinate,
    T as mix,
    X as vec3,
    Y as vec2,
    Z as vec4,
    _ as floor,
    a as If,
    ct as Color,
    et as NodeMaterial,
    g as float,
    gt as Mesh,
    h as exp,
    ht as Matrix4,
    i as Fn,
    jt as Vector3,
    m as dot,
    o as Loop,
    v as fract,
} from "./three.tsl-DzeAb1E3.js";
import { createFieldTrails } from "./FieldLines.js";
import HaloEmbers from "./HaloEmbers.js";

const DEG = Math.PI / 180;
const colorKeys = ["coreColor", "shadowColor", "bodyColor", "rimColor", "highlightColor", "glowColor"];
const numberKeys = ["bodySize", "wobble", "warp", "noiseScale", "dissolve", "breakScale", "edgeSoftness",
    "glowSpread", "glowOpacity", "glowBreakup", "bandSoftness", "grain", "rimWidth", "contrast",
    "lightAmount", "blotches", "opacity", "coreOpacity", "brightness"];

// 13 · Spirit: a cel-shaded ghost of energy that boils around the ring.
// The tube is grown into a wide invisible envelope in the vertex stage, so the mesh,
// its geometry settings and the scroll animation stay exactly as they are. Each fragment
// then finds where its view ray passes closest to the ring's centre line and draws the
// spirit from that distance: a noisy, posterized bubble whose rim is brightest, with a
// torn edge that breaks up into a soft warm haze before the envelope ends.
export default class SpiritSurface {
    constructor(halo) {
        this.toLocal = new Matrix4();
        this.viewLight = new Vector3();
        this.localLight = new Vector3();
        this.localEye = new Vector3();
        // Light and eye are fixed to the camera while the halo turns with the scroll.
        const perObject = (value, read) => uniform(value).onObjectUpdate((frame) => {
            this.sync(frame);
            return read();
        });
        this.eye = perObject(new Vector3(), () => this.localEye);
        this.light = perObject(new Vector3(), () => this.localLight);

        this.uniforms = Object.fromEntries([
            ...colorKeys.map(key => [key, uniform(new Color())]),
            ...numberKeys.map(key => [key, uniform(0)]),
        ]);
        this.ringRadius = uniform(24);
        this.tubeRadius = uniform(4);
        this.shellRadius = uniform(10);
        this.bands = uniform(5);
        // Motion state: continuous accumulators and the stepped values the shader sees.
        this.flowCos = uniform(1);
        this.flowSin = uniform(0);
        this.rise = uniform(0);
        this.boil = uniform(0);
        this.grainSeed = uniform(0);
        this.clock = 0;
        this.motion = { angle: 0, rise: 0, boil: 0 };
        this.held = { ...this.motion };
        this.step = -1;
        this.surfaces = new Map();
        this.halo = halo;
        this.trailPhase = uniform(0);
        this.trailOffset = uniform(0);
        this.trailUniforms = {
            lineDensity: uniform(2), flowBend: uniform(1.20), flowTwist: uniform(0),
            outsideReach: uniform(0), outsideIntensity: uniform(0),
            lineWidth: uniform(0.145), lineEdgeBlur: uniform(0.18), glowIntensity: uniform(0.98),
            traceColor: this.uniforms.bodyColor, filamentColor: this.uniforms.rimColor,
        };
        this.trails = createFieldTrails(halo, this.trailPhase, this.tubeRadius, this.trailUniforms,
            { startOffset: this.trailOffset, premultiplied: true });
        this.embers = new HaloEmbers(halo, {
            hot: this.uniforms.highlightColor, warm: this.uniforms.rimColor, ash: this.uniforms.shadowColor,
        }, true);

        // Spirit shades multiple translucent layers without writing depth.
        // The hover pass uses an invisible footprint for picking and occlusion.
        const depthMaterial = new NodeMaterial();
        depthMaterial.fragmentNode = vec4(0);
        depthMaterial.colorWrite = false;
        depthMaterial.transparent = true;
        this.interactionMesh = new Mesh(this.halo.mesh.geometry, depthMaterial);
        this.interactionMesh.visible = false;
        this.interactionMesh.renderOrder = this.halo.mesh.renderOrder + 3;
        this.halo.mesh.add(this.interactionMesh);
    }

    sync({ object, camera }) {
        this.toLocal.multiplyMatrices(camera.matrixWorldInverse, object.matrixWorld).invert();
        this.localEye.setFromMatrixPosition(this.toLocal);
        this.localLight.copy(this.viewLight).transformDirection(this.toLocal);
    }

    // The point at the same place around the ring, pushed out to the envelope radius.
    envelope(point) {
        const center = vec3(point.x, point.y, 0).normalize().mul(this.ringRadius);
        return center.add(point.sub(center).normalize().mul(this.shellRadius));
    }

    ringDistance(point) {
        return vec2(vec2(point.x, point.y).length().sub(this.ringRadius), point.z).length();
    }

    // One projection step onto the ring's local tangent line, kept within [low, high].
    project(entry, ray, t, low, high) {
        const q = entry.add(ray.mul(t));
        const radial = vec2(q.x, q.y).div(vec2(q.x, q.y).length().max(1e-4));
        const onRing = vec3(radial, 0).mul(this.ringRadius);
        const tangent = vec3(radial.y.negate(), radial.x, 0);
        const w = entry.sub(onRing);
        const along = ray.dot(tangent);
        const denominator = along.mul(along).oneMinus().max(1e-3);
        return along.mul(w.dot(tangent)).sub(w.dot(ray)).div(denominator).clamp(low, high);
    }

    refine(entry, ray, t, d, low, high) {
        let refined = t;
        for (let i = 0; i < 2; i++) refined = this.project(entry, ray, refined, low, high);
        return this.ringDistance(entry.add(ray.mul(refined))).lessThan(d).select(refined, t);
    }

    // Where the view ray passes closest to the ring's centre line. Near the ends of the ring a ray
    // can pass both the near and the far side without leaving the envelope; then both passes are
    // returned so neither side is cut off where the choice between them would flip.
    approaches(entry, ray) {
        // Store the search state in shader variables. Reusing nested selection
        // expressions here used to make the shader too large to compile promptly.
        const span = this.ringRadius.mul(this.shellRadius).sqrt().mul(4).toVar();
        const count = 14;
        const spacing = span.div(count - 1).toVar();
        const distanceAt = t => this.ringDistance(entry.add(ray.mul(t)));
        const prior = distanceAt(0).toVar();
        const current = distanceAt(spacing).toVar();
        const firstT = float(0).toVar();
        const firstD = prior.toVar();
        const nearestT = float(0).toVar();
        const nearestD = prior.toVar();
        const found = prior.lessThanEqual(current).toVar();

        Loop({ start: 1, end: count }, ({ i }) => {
            const t = float(i).mul(spacing).toVar();
            const next = distanceAt(float(i.add(1).min(count - 1)).mul(spacing)).toVar();
            const local = current.lessThanEqual(prior).and(current.lessThanEqual(next));
            If(found.not().and(local), () => {
                firstT.assign(t);
                firstD.assign(current);
                found.assign(true);
            });
            If(current.lessThan(nearestD), () => {
                nearestT.assign(t);
                nearestD.assign(current);
            });
            prior.assign(current);
            current.assign(next);
        });

        // A second approach belongs to this fragment only while the ray stays
        // inside the envelope between both passes.
        const hump = firstD.toVar();
        Loop({ start: 1, end: count - 1 }, ({ i }) => {
            const t = float(i).mul(spacing).toVar();
            If(t.greaterThan(firstT).and(t.lessThan(nearestT)), () => {
                hump.assign(hump.max(distanceAt(t)));
            });
        });
        const ridge = hump.sub(firstD.max(nearestD));
        const weight = smoothstep(0, this.tubeRadius.mul(0.6), ridge).mul(hump.lessThan(this.shellRadius).select(1, 0));
        const first = this.refine(entry, ray, firstT, firstD, firstT.sub(spacing).max(0), firstT.add(spacing).min(span));
        const second = this.refine(entry, ray, nearestT, nearestD, nearestT.sub(spacing).max(0), nearestT.add(spacing).min(span));
        return { first, second, weight };
    }

    // Round a 0..1 tone to cel bands; softness 1 melts the steps into a gradient.
    posterize(value, dither) {
        const { bandSoftness, grain } = this.uniforms;
        const scaled = value.mul(this.bands).add(dither.mul(grain));
        const base = floor(scaled);
        const width = bandSoftness.mul(0.5).add(0.001);
        const rise = smoothstep(width.negate().add(0.5), width.add(0.5), scaled.sub(base));
        return base.add(rise).div(this.bands).saturate();
    }

    hash(point) {
        let p3 = fract(vec3(point.x, point.y, point.x).mul(0.1031));
        p3 = p3.add(dot(p3, vec3(p3.y, p3.z, p3.x).add(33.33)));
        return fract(p3.x.add(p3.y).mul(p3.z));
    }

    // The spirit seen where the ray passes `closest`: straight colour and coverage.
    shade(closest, octaves, dither) {
        const u = this.uniforms;
        const T = this.tubeRadius;
        const radial = vec3(closest.x, closest.y, 0);
        const onRing = radial.mul(this.ringRadius.div(radial.length().max(1e-4)));
        const offset = closest.sub(onRing);
        const distance = offset.length();
        const radius = distance.div(T); // 1 = the original tube surface
        const outward = offset.div(distance.max(1e-4));

        // Noise space in tube units. Turning it about the ring axis carries the pattern
        // along the ring; shifting it along the axis makes the spirit rise.
        const local = closest.div(T);
        const spun = vec3(
            local.x.mul(this.flowCos).sub(local.y.mul(this.flowSin)),
            local.x.mul(this.flowSin).add(local.y.mul(this.flowCos)),
            local.z.sub(this.rise),
        ).mul(u.noiseScale);
        const boil = this.boil;
        const swirlPoint = spun.mul(0.55).add(vec3(boil.mul(0.31), boil.mul(-0.23), boil.mul(0.17)));
        const swirl = vec3(
            noise(swirlPoint),
            noise(swirlPoint.add(vec3(5.2, 1.3, -2.8))),
            noise(swirlPoint.add(vec3(-3.7, 4.1, 2.2))),
        );
        const warped = spun.add(swirl.mul(u.warp)).add(vec3(boil.mul(-0.19), boil.mul(0.27), boil.mul(-0.11)));
        let fbm = noise(warped);
        let amplitude = 1;
        let total = 1;
        for (let octave = 1; octave < octaves; octave++) {
            amplitude *= 0.42;
            total += amplitude;
            const scale = 2.07 ** octave;
            fbm = fbm.add(noise(warped.mul(scale).add(vec3(1.7 * octave, -3.1 * octave, 2.3 * octave))).mul(amplitude));
        }
        fbm = fbm.div(total);

        // Lumpy silhouette: the radius itself is pushed by the noise, which also bends
        // the inner tone bands into the wavy contours of the reference.
        const shaped = radius.add(fbm.mul(u.wobble));
        const tear = noise(warped.mul(u.breakScale).add(vec3(7.1, -2.3, 4.4)).add(vec3(0, 0, boil.mul(0.4))));
        const edge = u.bodySize;
        const nearEdge = smoothstep(edge.mul(0.5), edge, shaped);
        const eroded = shaped.add(tear.mul(u.dissolve).mul(nearEdge));
        // The body keeps its cel bands up to the edge and dissolves outward from it.
        const body = smoothstep(edge, edge.add(u.edgeSoftness.mul(2)), eroded).oneMinus();

        // Cel tone: dark-to-bright towards the rim, and the side facing the light runs hot.
        const rim = eroded.div(edge).saturate();
        const lit = outward.dot(this.light).mul(u.lightAmount).mul(rim);
        // Broad flat interior, cel bands only in the outer part of the radius like the reference.
        const tone = smoothstep(u.rimWidth.oneMinus(), 1, rim).add(lit).sub(0.5).mul(u.contrast).add(0.5).saturate();
        const level = this.posterize(tone, dither);
        const toned = mix(u.coreColor, u.bodyColor, smoothstep(0, 0.42, level));
        const ramped = mix(mix(toned, u.rimColor, smoothstep(0.42, 0.78, level)), u.highlightColor, smoothstep(0.78, 1, level));
        // Slow drifting patches inside the bubble, in the shadow tone.
        const patch = this.posterize(smoothstep(0.02, 0.38, swirl.z).mul(rim.oneMinus().mul(1.6).saturate()), dither)
            .mul(u.blotches);
        const bodyColor = mix(ramped, u.shadowColor, patch);
        const bodyAlpha = mix(u.coreOpacity, 1, level).add(patch.mul(0.3)).saturate().mul(body);

        // Outside the body the energy thins into a haze torn by the same noise.
        const beyond = eroded.sub(edge).max(0);
        const torn = mix(1, tear.mul(0.5).add(0.5).mul(1.7).saturate(), u.glowBreakup);
        const glow = exp(beyond.div(u.glowSpread).negate()).mul(torn).mul(u.glowOpacity).mul(body.oneMinus());

        // The envelope edge is never seen: everything fades out well inside it.
        const limit = this.shellRadius.div(T);
        const fade = smoothstep(limit.mul(0.72), limit.mul(0.97), radius).oneMinus();
        const behind = glow.mul(bodyAlpha.oneMinus());
        const coverage = bodyAlpha.add(behind).max(1e-4);
        return {
            color: bodyColor.mul(bodyAlpha).add(u.glowColor.mul(behind)).div(coverage),
            alpha: coverage.mul(fade).saturate(),
        };
    }

    build(octaves) {
        const u = this.uniforms;
        const shade = (closest, dither) => {
            const { color, alpha } = this.shade(closest, octaves, dither);
            return vec4(color, alpha);
        };
        const cloud = Fn(() => {
            const entry = this.envelope(positionLocal).toVar();
            const ray = entry.sub(this.eye).normalize().toVar();
            const { first, second, weight } = this.approaches(entry, ray);
            const dither = this.hash(screenCoordinate.xy
                .add(vec2(this.grainSeed.mul(17.31), this.grainSeed.mul(-9.73)))).sub(0.5).toVar();
            const near = shade(entry.add(ray.mul(first)), dither).toVar();
            const far = vec4(0).toVar();
            If(weight.greaterThan(0.001), () => {
                far.assign(shade(entry.add(ray.mul(second)), dither));
            });
            const farAlpha = far.a.mul(weight).mul(near.a.oneMinus());
            const coverage = near.a.add(farAlpha);
            const straight = near.rgb.mul(near.a).add(far.rgb.mul(farAlpha)).div(coverage.max(1e-4));
            return vec4(straight.mul(u.brightness), coverage.mul(u.opacity).saturate());
        })();
        return {
            color: cloud.rgb,
            opacity: cloud.a,
            premultiplied: true,
            position: this.envelope(positionLocal),
            depthWrite: false,
            interactionMesh: this.interactionMesh,
            maskOpacity: true,
            advance: delta => this.advance(delta),
        };
    }

    advance(delta) {
        const dt = Math.min(delta, 0.1);
        const period = Math.PI * 20;
        this.trailPhase.value = (this.trailPhase.value + dt * this.trailSpeed + period) % period;
        this.embers.advance(dt);
        const { motion, held } = this;
        motion.angle += dt * this.alongSpeed;
        motion.rise += dt * this.riseSpeed;
        motion.boil += dt * this.boilSpeed;
        this.clock += dt;
        let shown = motion;
        if (this.stepRate > 0) {
            // Drawn on steps like the reference: hold, then move quickly to the current state.
            const frames = this.clock * this.stepRate;
            const step = Math.floor(frames);
            if (step !== this.step) {
                this.step = step;
                Object.assign(held, this.shown ?? motion);
            }
            const start = 1 - this.stepBlend;
            const f = frames - step;
            const x = this.stepBlend > 0 ? Math.min(Math.max((f - start) / this.stepBlend, 0), 1) : 0;
            const ease = x * x * (3 - 2 * x);
            shown = {
                angle: held.angle + (motion.angle - held.angle) * ease,
                rise: held.rise + (motion.rise - held.rise) * ease,
                boil: held.boil + (motion.boil - held.boil) * ease,
            };
            this.grainSeed.value = step % 997;
        } else {
            this.grainSeed.value = Math.floor(this.clock * 24) % 997;
        }
        this.shown = shown;
        this.flowCos.value = Math.cos(shown.angle);
        this.flowSin.value = Math.sin(shown.angle);
        this.rise.value = shown.rise;
        this.boil.value = shown.boil;
    }

    deactivate() {
        this.trails.visible = false;
        this.embers.mesh.visible = false;
    }

    refreshInteractionMesh(settings, geometry) {
        const radius = geometry.radius;
        const tube = Math.min(this.shellRadius.value, geometry.tube *
            (settings.bodySize + settings.edgeSoftness + Math.min(settings.glowSpread * 0.2, 0.35)));
        if (radius === this.interactionRadius && tube === this.interactionTube) return;
        const Torus = this.halo.mesh.geometry.constructor;
        const previous = this.interactionMesh.geometry;
        this.interactionMesh.geometry = new Torus(radius, tube, 16, 72);
        if (this.interactionRadius !== undefined) previous.dispose();
        this.interactionRadius = radius;
        this.interactionTube = tube;
    }

    refresh(settings, geometry) {
        for (const key of colorKeys) this.uniforms[key].value.set(settings[key]);
        for (const key of numberKeys) this.uniforms[key].value = settings[key];
        this.ringRadius.value = geometry.radius;
        this.tubeRadius.value = geometry.tube;
        const room = geometry.radius / geometry.tube * 0.94 - 1;
        const offset = Math.max(0, Math.min(room, 0.18 + Math.max(0, settings.bodySize - 1) * 0.64));
        this.trailOffset.value = offset;
        this.trailUniforms.outsideReach.value = Math.max(0, Math.min(room - offset, settings.trailReach));
        this.trailUniforms.outsideIntensity.value = settings.trailIntensity;
        this.trailSpeed = settings.trailSpeed;
        this.trails.geometry = this.halo.mesh.geometry;
        this.trails.visible = this.trailUniforms.outsideReach.value > 0 && settings.trailIntensity > 0;
        this.embers.refresh(settings, geometry, offset);
        // Keep the envelope inside the ring hole so it never folds over itself.
        this.shellRadius.value = Math.min(geometry.tube * settings.cloudReach, geometry.radius * 0.92);
        if (settings.hoverBloom || settings.cursorGas) this.refreshInteractionMesh(settings, geometry);
        this.bands.value = Math.max(1, Math.round(settings.bands));
        const direction = settings.flowDirection * DEG;
        // Flow speed is in tube radii per second, along the ring and up its axis.
        this.alongSpeed = settings.flowSpeed * Math.cos(direction) * geometry.tube / geometry.radius;
        this.riseSpeed = settings.flowSpeed * Math.sin(direction);
        this.boilSpeed = settings.morphSpeed;
        this.stepRate = Math.round(settings.stepRate);
        this.stepBlend = settings.stepBlend;
        const azimuth = settings.lightAzimuth * DEG;
        const elevation = settings.lightElevation * DEG;
        this.viewLight.set(Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation), Math.cos(azimuth) * Math.cos(elevation));

        const octaves = Math.max(1, Math.round(settings.octaves));
        if (!this.surfaces.has(octaves)) this.surfaces.set(octaves, this.build(octaves));
        return this.surfaces.get(octaves);
    }
}
