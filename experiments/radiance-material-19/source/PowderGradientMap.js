import {
    B as smoothstep, D as noise, K as uniform, P as positionLocal, Tt as SRGBColorSpace,
    U as texture, X as vec3, Y as vec2, ct as Color, fwidth, ft as LinearFilter,
    lt as DataTexture, p as cos, v as fract, z as sin,
} from "./three.tsl-DzeAb1E3.js";
import { gradientStopsFor, GRADIENT_SIZE } from "./GradientStops.mjs";

const TAU = Math.PI * 2;
const RAMP_SIZE = 512;
const styles = { prism: 0, powder: 1, opal: 2 };

// Periodic cubic interpolation, using a monotone tangent at each color stop.
// The hue moves continuously through the first texel and the last texel.
export function buildGradientRamp(stops, bytes = new Uint8Array(RAMP_SIZE * 4)) {
    const ordered = [...stops].sort((a, b) => a.position - b.position);
    const positions = ordered.map(stop => stop.position / GRADIENT_SIZE);
    const channels = ordered.map(({ color }) => new Color(color).toArray());
    const count = stops.length;
    const first = positions[0];
    const widths = positions.map((start, i) => (positions[i + 1] ?? (first + 1)) - start);
    const slopes = channels.map((color, i) => color.map((value, c) =>
        (channels[(i + 1) % count][c] - value) / widths[i]));
    const tangents = slopes.map((slope, i) => slope.map((right, c) => {
        const left = slopes[(i + count - 1) % count][c];
        return left * right > 0 ? 2 * left * right / (left + right) : 0;
    }));
    const color = new Color();
    let reached = 0;
    for (let pixel = 0; pixel < RAMP_SIZE; pixel++) {
        const u = pixel / (RAMP_SIZE - 1);
        while (reached + 1 < count && u >= positions[reached + 1]) reached++;
        const segment = u < first ? count - 1 : reached;
        const next = (segment + 1) % count;
        const width = widths[segment];
        const t = ((u < first ? u + 1 : u) - positions[segment]) / width;
        const fraction = t * t * (3 - 2 * t);
        const fromTangent = t * (1 - t) ** 2 * width;
        const toTangent = t * t * (t - 1) * width;
        const channel = c => channels[segment][c] * (1 - fraction) + channels[next][c] * fraction
            + tangents[segment][c] * fromTangent + tangents[next][c] * toTangent;
        color.setRGB(channel(0), channel(1), channel(2)).convertLinearToSRGB();
        bytes.set([color.r, color.g, color.b].map(c => Math.round(Math.min(1, Math.max(0, c)) * 255)), pixel * 4);
        bytes[pixel * 4 + 3] = 255;
    }
    return bytes;
}

export default class PowderGradientMap {
    constructor() {
        this.style = uniform(0);
        this.phase = uniform(0);
        this.noiseAmount = uniform(0);
        this.noiseScale = uniform(2);
        this.grainAmount = uniform(0);
        this.grainSize = uniform(1);
        this.ramp = new DataTexture(new Uint8Array(RAMP_SIZE * 4), RAMP_SIZE, 1);
        this.ramp.colorSpace = SRGBColorSpace;
        this.ramp.minFilter = LinearFilter;
        this.ramp.magFilter = LinearFilter;
    }

    palette({ phase, tube, reflected, up, width, bend }) {
        const acrossTube = sin(tube.sub(0.6)).mul(width.mul(0.48));
        const twist = sin(tube.add(cos(phase).mul(0.4))).mul(sin(phase.add(0.6))).mul(bend).mul(0.21);
        const satin = reflected.dot(up).mul(0.20);
        const opal = sin(tube.add(phase)).mul(bend).mul(0.16);
        const radius = cos(tube).mul(0.23).add(1);
        const point = vec3(cos(phase).mul(radius), sin(phase).mul(radius), sin(tube).mul(0.38));
        const powder = noise(point.mul(this.noiseScale).add(vec3(3, 11, 5)), 1, 0)
            .mul(this.noiseAmount).mul(0.15);
        const warp = this.style.equal(styles.prism).select(satin, this.style.equal(styles.powder).select(powder, opal));
        const u = fract(phase.add(acrossTube).add(twist).add(warp).div(TAU));
        const texel = u.mul((RAMP_SIZE - 1) / RAMP_SIZE).add(0.5 / RAMP_SIZE);
        return texture(this.ramp, vec2(texel, 0.5)).level(0).rgb;
    }

    applyGrain(light) {
        const point = positionLocal.mul(this.grainSize);
        const footprint = fwidth(point).length();
        const filter = smoothstep(0.55, 2.15, footprint).oneMinus();
        const grain = noise(point, 1, 0).mul(filter).mul(this.grainAmount);
        return light.mul(grain.add(1));
    }

    advance(delta, radiansPerSecond) {
        this.phase.value = (this.phase.value + delta * radiansPerSecond) % TAU;
    }

    refresh(settings) {
        this.style.value = styles[settings.gradientStyle];
        this.noiseAmount.value = settings.gradientNoiseAmount;
        this.noiseScale.value = settings.gradientNoiseScale;
        this.grainAmount.value = settings.gradientGrainAmount;
        this.grainSize.value = 1 / settings.gradientGrainSize;

        const stops = gradientStopsFor(settings);
        const paletteKey = JSON.stringify(stops);
        if (this.paletteKey === paletteKey) return;
        buildGradientRamp(stops, this.ramp.image.data);
        this.ramp.needsUpdate = true;
        this.paletteKey = paletteKey;
    }
}
