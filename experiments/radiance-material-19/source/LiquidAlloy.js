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
    k as normalMap,
    j as normalize,
    m as dot,
    z as sin,
} from "./three.tsl-DzeAb1E3.js";

const TAU = Math.PI * 2;
const cos = (angle) => sin(angle.add(Math.PI / 2));

export default class LiquidAlloy {
    constructor() {
        this.gold = uniform(new Color());
        this.silver = uniform(new Color());
        this.shadow = uniform(new Color());
        this.glowColor = uniform(new Color());
        this.reflectionTint = uniform(new Color());
        this.foldDepth = uniform(0.6);
        this.tubeRatio = uniform(0.16);
        this.flowBend = uniform(1);
        this.phase = uniform(0);
        this.highlightWidth = uniform(0.17);
        this.highlightIntensity = uniform(1.9);
        this.glowIntensity = uniform(1);
    }

    surfaceNode() {
        // TorusGeometry U follows the major circle and V wraps around the tube.
        // Integer harmonics keep both seams continuous while the folds bend along U.
        const aroundRing = uv().x.mul(TAU).add(this.phase);
        const aroundTube = uv().y.mul(TAU);
        const winding = aroundTube.sub(aroundRing);
        const wave = aroundRing.add(0.8);
        const longBend = sin(wave).mul(0.94).add(sin(aroundRing.mul(2).sub(0.41)).mul(0.38));
        const shortBend = sin(aroundRing.mul(2).add(1.3)).mul(0.45)
            .add(sin(aroundRing.sub(0.23)).mul(0.48));
        const fold = winding.add(longBend.mul(this.flowBend)).add(0.41);
        const shoulder = winding.mul(2).sub(shortBend.mul(this.flowBend)).add(1.28);
        const amplitude = sin(aroundRing.sub(0.62)).mul(0.23).add(0.71);
        const deepFold = sin(fold).mul(amplitude);
        const shallowFold = sin(shoulder).mul(0.27);
        const longSlope = cos(wave).mul(0.94).add(cos(aroundRing.mul(2).sub(0.41)).mul(0.76));
        const shortSlope = cos(aroundRing.mul(2).add(1.3)).mul(0.9)
            .add(cos(aroundRing.sub(0.23)).mul(0.48));
        const tangent = deepFold.mul(longSlope.mul(this.flowBend).sub(1))
            .sub(shallowFold.mul(shortSlope.mul(this.flowBend).add(2)))
            .add(cos(fold).mul(cos(aroundRing.sub(0.62))).mul(-0.23));
        const longitudinalScale = this.tubeRatio.div(cos(aroundTube).mul(this.tubeRatio).add(1).max(0.2))
            .mul(2.15).min(0.75);
        const slope = vec3(tangent.mul(longitudinalScale), deepFold.add(shallowFold.mul(2)), 0).mul(this.foldDepth);
        const foldedNormal = normalMap(slope.add(vec3(0, 0, 1)).mul(0.5).add(0.5));
        const geometryNormal = normalMap(vec3(0.5, 0.5, 1));
        // Keep the existing relief and add the fold slopes in the torus tangent frame.
        const normal = normalize(normalView.add(foldedNormal.sub(geometryNormal)));
        const reflection = normal.mul(dot(normal, viewDirection).mul(2)).sub(viewDirection);

        const alloyBoundary = cos(fold.add(0.12)).add(sin(aroundRing.sub(0.72)).mul(0.34));
        const goldWeight = smoothstep(-0.3, 0.34, alloyBoundary);
        const alloy = mix(this.silver, this.gold, goldWeight);
        const light = dot(reflection, vec3(-0.42, 0.67, 0.61)).mul(0.5).add(0.5);
        const reflectedField = pow(smoothstep(0.22, 0.91, light), 1.48);
        const body = mix(this.shadow, alloy, reflectedField.mul(0.91).add(0.065));

        const keyDistance = abs(dot(reflection, vec3(0.14, 0.89, 0.43)).sub(0.25));
        const fillDistance = abs(dot(reflection, vec3(-0.55, 0.25, 0.797)).add(0.28));
        const key = smoothstep(this.highlightWidth.mul(0.19), this.highlightWidth, keyDistance)
            .oneMinus().mul(smoothstep(0.18, 0.68, light));
        const fill = smoothstep(this.highlightWidth.mul(0.32), this.highlightWidth.mul(2.4), fillDistance)
            .oneMinus().mul(smoothstep(0.34, 0.82, light));
        const specularTint = mix(this.reflectionTint, this.glowColor, goldWeight.mul(0.72));
        const highlights = specularTint.mul(key.mul(0.85).add(fill.mul(0.46))).mul(this.highlightIntensity);

        const crestDistance = cos(fold.add(0.91)).oneMinus();
        const crest = smoothstep(0.011, 0.17, crestDistance).oneMinus();
        const filament = this.glowColor.mul(crest.mul(smoothstep(0.19, 0.8, light)).mul(0.83).add(0.036))
            .mul(this.glowIntensity);
        return body.add(highlights).add(filament);
    }

    refresh(settings, geometry) {
        this.gold.value.set(settings.goldColor);
        this.silver.value.set(settings.silverColor);
        this.shadow.value.set(settings.shadowColor);
        this.glowColor.value.set(settings.glowColor);
        if (settings.reflectionTint) this.reflectionTint.value.set(settings.reflectionTint);
        else this.reflectionTint.value.setRGB(0.9, 0.96, 1);
        this.foldDepth.value = settings.foldDepth;
        this.tubeRatio.value = geometry.tube / geometry.radius;
        this.flowBend.value = settings.flowBend;
        this.phase.value = settings.flowPhase * Math.PI / 180;
        this.highlightWidth.value = settings.highlightWidth;
        this.highlightIntensity.value = settings.highlightIntensity;
        this.glowIntensity.value = settings.glowIntensity;
    }
}
