import {
    A as normalView,
    B as smoothstep,
    F as viewDirection,
    I as pow,
    J as uv,
    P as positionLocal,
    K as uniform,
    T as mix,
    X as vec3,
    Z as vec4,
    c as abs,
    ct as Color,
    et as NodeMaterial,
    fwidth,
    gt as Mesh,
    m as dot,
    p as cos,
    z as sin,
} from "./three.tsl-DzeAb1E3.js";

const TAU = Math.PI * 2;
const colorKeys = ["bodyColor", "traceColor", "filamentColor", "sparkColor"];
const numberKeys = ["bodyOpacity", "edgeFade", "lineWidth", "lineDensity", "traceStrength",
    "flowBend", "flowTwist", "pulseStrength", "glowIntensity", "outsideReach", "outsideIntensity", "lineEdgeBlur"];

export function contour(value, level, width, blur, softness = 1) {
    const filter = fwidth(value).mul(0.48).min(0.45);
    const edge = width.mul(blur.mul(1.55).add(softness));
    const coverage = edge.div(edge.add(filter.mul(0.67)));
    return smoothstep(width.mul(blur.mul(-0.19).add(0.24)), edge.add(filter), abs(value.sub(level))).oneMinus().mul(coverage);
}

export function fieldFlow(time, { lineDensity, flowBend, flowTwist }, angles = null) {
    const angle = uv();
    const ring = (angles?.ring ?? angle.x.mul(TAU)).sub(time.mul(0.6));
    const tube = (angles?.tube ?? angle.y.mul(TAU)).add(time.mul(0.2));

    // Integer spatial harmonics keep the field continuous at both UV seams.
    const drift = sin(ring.mul(3).sub(tube).add(time.mul(0.6))).mul(0.62)
        .add(sin(ring.mul(5).add(tube).sub(time.mul(0.4))).mul(0.41))
        .add(sin(ring.mul(2).sub(tube.mul(2)).add(time.mul(0.5))).mul(0.22));
    const u = ring.add(sin(tube.mul(2).sub(ring.mul(3)).add(time.mul(0.3))).mul(flowBend).mul(0.16));
    const v = tube.add(drift.mul(flowBend)).add(ring.mul(flowTwist)).mul(lineDensity);

    // Draw the contours of the moving field. Where folds meet, contours pinch
    // into loops and separate again. A second field supplies the colored trails.
    const field = cos(v.mul(2).add(u.mul(2)).add(time.mul(0.1))).mul(0.57)
        .add(cos(v.add(u.mul(7)).sub(time.mul(0.5))).mul(0.42))
        .add(cos(v.mul(3).sub(u.mul(5)).add(time.mul(0.3))).mul(0.19));
    const afterimage = cos(v.mul(3).sub(u.mul(2)).add(time.mul(0.4)))
        .add(cos(v.add(u.mul(5)).sub(time.mul(0.6))).mul(0.43));
    const packet = sin(ring.mul(3).add(time.mul(0.5)).add(sin(tube).mul(0.58))).mul(0.58)
        .add(cos(ring.mul(2).sub(tube).sub(time.mul(0.8))).mul(0.27))
        .add(sin(ring.mul(5).add(tube).add(time.mul(0.7))).mul(0.15));
    return { ring, tube, field, afterimage, packet };
}

export function createFieldTrails(halo, phase, tubeRadius, uniforms, { flow = fieldFlow(phase, uniforms), startOffset = 0, premultiplied = false } = {}) {
    const { ring, tube, field, afterimage, packet } = flow;
    const { outsideReach, outsideIntensity, lineWidth, traceColor, filamentColor, glowIntensity, lineEdgeBlur } = uniforms;
    const wave = sin(ring.mul(3).add(tube).sub(phase.mul(0.7)))
        .add(cos(ring.mul(5).sub(tube.mul(2)).add(phase.mul(0.2))).mul(0.54));
    const lift = smoothstep(-0.86, 1.52, wave);
    const distance = lift.mul(outsideReach).add(startOffset).mul(tubeRadius);
    const sectionNormal = vec3(cos(uv().x.mul(TAU)).mul(cos(uv().y.mul(TAU))),
        sin(uv().x.mul(TAU)).mul(cos(uv().y.mul(TAU))), sin(uv().y.mul(TAU)));

    const fieldLine = contour(field, 0.18, lineWidth.mul(0.76), lineEdgeBlur, 1.35);
    const echo = contour(afterimage, -0.24, lineWidth.mul(0.55), lineEdgeBlur, 1.6);
    const energy = smoothstep(-0.64, 0.76, packet);
    // The same contours reach out from the tube, tapering as the path drifts away.
    const taper = smoothstep(0.025, 0.23, lift).mul(lift.mul(0.45).oneMinus());
    const reveal = halo.sweep(halo.reveal.progress).covered.mul(halo.projectsFront.covered.oneMinus());
    const amount = fieldLine.mul(energy.mul(0.66).add(0.19))
        .add(echo.mul(energy.mul(0.24).add(0.10))).mul(taper).mul(outsideIntensity);
    const color = mix(traceColor, filamentColor, energy.mul(0.80).mul(fieldLine));
    const opacity = amount.saturate().mul(reveal);
    const material = new NodeMaterial();
    material.positionNode = positionLocal.add(sectionNormal.mul(distance));
    const light = color.mul(glowIntensity);
    material.fragmentNode = vec4(premultiplied ? light : light.div(opacity.max(0.24)), opacity);
    material.transparent = true;
    material.depthWrite = false;
    const mesh = new Mesh(halo.mesh.geometry, material);
    mesh.frustumCulled = false;
    mesh.layers.mask = halo.mesh.layers.mask;
    mesh.renderOrder = halo.mesh.renderOrder + 1;
    halo.mesh.add(mesh);
    return mesh;
}

export default class FieldLines {
    constructor(halo) {
        this.phase = uniform(0);
        this.uniforms = Object.fromEntries([
            ...colorKeys.map(key => [key, uniform(new Color())]),
            ...numberKeys.map(key => [key, uniform(0)]),
        ]);
        this.tubeRadius = uniform(1);
        const flow = fieldFlow(this.phase, this.uniforms);
        this.surface = { ...this.surfaceNodes(flow), maskOpacity: true, advance: delta => this.advance(delta) };
        this.extensions = createFieldTrails(halo, this.phase, this.tubeRadius, this.uniforms, { flow });
    }

    surfaceNodes({ tube, field, afterimage, packet }) {
        const { bodyColor, bodyOpacity, edgeFade, traceColor, filamentColor, sparkColor,
            lineWidth, traceStrength, pulseStrength, glowIntensity, lineEdgeBlur } = this.uniforms;
        const filament = contour(field, 0.18, lineWidth, lineEdgeBlur);
        const halo = contour(field, 0.18, lineWidth, lineEdgeBlur, 3.2);
        const trace = contour(afterimage, -0.24, lineWidth.mul(0.68), lineEdgeBlur, 1.4);
        const energy = smoothstep(-0.47, 0.82, packet);
        const spark = pow(energy, 3).mul(pulseStrength);
        const facing = abs(dot(normalView, viewDirection)).saturate();
        const feather = mix(1, smoothstep(0, 0.70, facing), edgeFade);
        const echoes = trace.mul(energy.mul(0.68).add(0.25)).mul(traceStrength);
        const sheen = smoothstep(0.05, 0.84, cos(tube.add(1.1).add(packet.mul(0.65))));
        const rose = sheen.mul(facing.mul(-0.30).add(0.73)).add(echoes.mul(0.32)).saturate();
        const body = mix(bodyColor, traceColor, rose);

        const core = filament.mul(spark).mul(1.15).saturate();
        const filamentTint = mix(filamentColor, sparkColor, core);
        const bright = filament.mul(0.68).add(halo.mul(0.27)).mul(energy.mul(0.57).add(0.43));
        const color = mix(body, filamentTint, bright.mul(glowIntensity).saturate())
            .mul(core.mul(glowIntensity).mul(0.22).add(1));
        const cover = filament.mul(0.78).add(halo.mul(0.25)).add(echoes.mul(0.31)).saturate();
        const opacity = mix(bodyOpacity, 1, cover).mul(feather);
        // The halo compositor weights RGB by alpha twice. Compensate once so
        // translucent folds still carry their tint over the white backdrop.
        return { color: color.div(opacity.max(0.20)), opacity };
    }

    deactivate() {
        this.extensions.visible = false;
    }

    advance(delta) {
        if (this.speed === 0) return;
        // Every temporal harmonic repeats over this interval, including when reversed.
        const period = TAU * 10;
        const phase = this.phase.value + Math.min(delta, 0.1) * this.speed;
        this.phase.value = (phase + period) % period;
    }

    refresh(settings, mesh, geometry) {
        for (const key of colorKeys) this.uniforms[key].value.set(settings[key]);
        for (const key of numberKeys) this.uniforms[key].value = settings[key];
        this.speed = settings.flowSpeed;
        this.tubeRadius.value = geometry.tube;
        this.extensions.geometry = mesh.geometry;
        this.extensions.visible = settings.outsideReach > 0 && settings.outsideIntensity > 0;
        return this.surface;
    }
}
