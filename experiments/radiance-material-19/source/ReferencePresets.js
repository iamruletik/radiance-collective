import {
    A as normalView,
    B as smoothstep,
    F as viewDirection,
    I as pow,
    J as uv,
    K as uniform,
    T as mix,
    X as vec3,
    c as abs,
    ct as Color,
    h as exp,
    k as normalMap,
    m as dot,
    z as sin,
} from "./three.tsl-DzeAb1E3.js";

const TAU = Math.PI * 2;
const cos = (angle) => sin(angle.add(Math.PI / 2));
const peak = (angle, spread) => exp(cos(angle).sub(1).div(spread));

export default class ReferencePresets {
    constructor() {
        this.lightColor = uniform(new Color());
        this.goldColor = uniform(new Color());
        this.shadowColor = uniform(new Color());
        this.arcRotation = uniform(0);
        this.bandWidth = uniform(0.76);
        this.edgeHighlight = uniform(0.76);
        this.fillLight = uniform(0.52);
        this.edgeSoftness = uniform(0.72);
        this.flowContrast = uniform(0.78);
        this.glowIntensity = uniform(1);
    }

    setup() {
        // Major-circle and cross-section angles are periodic at both geometry seams.
        const ring = uv().x.mul(TAU).add(this.arcRotation);
        const tube = uv().y.mul(TAU);
        const normalDotView = dot(normalView, viewDirection);
        const reflection = normalView.mul(normalDotView.mul(2)).sub(viewDirection);
        const facing = abs(normalDotView).min(1);
        const unperturbedFacing = abs(dot(normalMap(vec3(0.5, 0.5, 1)), viewDirection)).min(1);
        const air = this.airSurface(ring, tube, unperturbedFacing);
        this.surfaces = {
            inner: { color: this.innerSurface(ring, tube, facing, reflection) },
            directed: { color: this.directedSurface(ring, tube, facing, reflection) },
            air,
        };
    }

    innerSurface(ring, tube, facing, reflection) {
        const wave = sin(ring.sub(0.35));
        const bend = wave.mul(0.53).add(sin(ring.mul(2).add(0.76)).mul(0.17));
        const section = tube.add(bend);
        const wide = this.bandWidth.mul(cos(ring.add(0.35)).mul(0.12).add(0.30));
        const main = peak(section.sub(0.86), wide).mul(peak(ring.sub(1.21), 0.97).mul(0.66).add(0.34));
        const fill = peak(section.sub(4.0), this.bandWidth.mul(0.5))
            .mul(peak(ring.add(1.91), 0.74).mul(0.62).add(0.3));
        const room = dot(reflection, vec3(-0.35, 0.53, 0.77)).mul(0.5).add(0.5);
        const wash = main.add(fill).mul(room.mul(0.4).add(0.68)).min(1);
        const ochre = mix(this.shadowColor, this.goldColor, smoothstep(0.02, 0.63, wash).mul(0.88).add(0.12));
        const surface = mix(ochre, this.lightColor, smoothstep(0.34, 0.94, wash));
        const trim = pow(facing.oneMinus(), 5.2).mul(peak(ring.sub(1.07), 0.37).mul(0.71)
            .add(peak(ring.add(2.31), 0.29).mul(0.58)));
        return surface.mul(this.glowIntensity).add(this.lightColor.mul(trim).mul(this.edgeHighlight));
    }

    directedSurface(ring, tube, facing, reflection) {
        const band = this.bandWidth;
        const main = peak(ring.sub(1.05), band.mul(0.085))
            .mul(peak(tube.sub(sin(ring.add(0.23)).mul(0.29)).sub(1.7), 0.66).mul(0.82).add(0.18));
        const second = peak(ring.add(1.66), band.mul(0.091))
            .mul(peak(tube.add(sin(ring).mul(0.26)).sub(3.54), 0.78).mul(0.84).add(0.16));
        const third = peak(ring.sub(0.16), band.mul(0.057))
            .mul(peak(tube.sub(0.89), 0.87).mul(0.72).add(0.28));
        const spots = main.add(second.mul(0.74)).add(third.mul(0.56));
        const grazingLight = pow(facing.oneMinus(), 2.8).mul(0.17);
        const ambient = dot(reflection, vec3(0.5, -0.16, 0.85)).mul(0.5).add(0.5);
        const sideReflection = smoothstep(0.2, 0.89, ambient).mul(0.34).add(grazingLight);
        const dim = mix(this.shadowColor, this.goldColor, sideReflection).mul(this.fillLight);
        const warmPlate = this.goldColor.mul(spots.mul(0.76));
        const hotCenter = this.lightColor.mul(pow(spots.min(1), 1.52)).mul(this.glowIntensity);
        return dim.add(warmPlate).add(hotCenter);
    }

    airSurface(ring, tube, facing) {
        const front = peak(ring.sub(1.45), 0.40);
        const back = peak(ring.add(1.18), 0.36);
        const asymmetric = front.mul(0.99).add(back.mul(0.72)).add(peak(ring.sub(3.12), 0.72).mul(0.26)).min(1);
        const density = mix(0.72, asymmetric.mul(0.97).add(0.16), this.flowContrast);
        const crossSection = cos(tube.sub(sin(ring.sub(0.46)).mul(0.91)).sub(1.17)).mul(0.20).add(0.87);
        const fading = this.edgeSoftness.mul(mix(1.15, 0.72, density.min(1)));
        const softCore = smoothstep(0.03, fading.mul(0.75).add(0.21), facing);
        const white = smoothstep(0.21, 0.92, density.mul(crossSection).mul(softCore));
        const opacity = pow(smoothstep(0.014, fading.mul(0.83).add(0.12), facing), 0.86);
        const color = mix(this.goldColor, this.lightColor, white)
            .mul(density).mul(softCore.mul(0.81).add(0.19)).mul(this.glowIntensity);
        return { color, opacity };
    }

    refresh(preset, settings) {
        this.lightColor.value.set(settings.lightColor);
        this.goldColor.value.set(settings.goldColor);
        this.arcRotation.value = settings.arcRotation * Math.PI / 180;
        this.glowIntensity.value = settings.glowIntensity;
        if (preset === "air") {
            this.edgeSoftness.value = settings.edgeSoftness;
            this.flowContrast.value = settings.flowContrast;
        } else {
            this.shadowColor.value.set(settings.shadowColor);
            this.bandWidth.value = settings.bandWidth;
            if (preset === "inner") this.edgeHighlight.value = settings.edgeHighlight;
            else this.fillLight.value = settings.fillLight;
        }
        return this.surfaces[preset];
    }
}
