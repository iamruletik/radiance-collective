import {
    A as normalView,
    B as smoothstep,
    F as viewDirection,
    I as pow,
    K as uniform,
    P as positionLocal,
    T as mix,
    c as abs,
    ct as Color,
    jt as Vector3,
    m as dot,
} from "./three.tsl-DzeAb1E3.js";
import FieldLines from "./FieldLines.js";
import ForceLinesSurface from "./ForceLinesSurface.js";
import FrostedFinish from "./FrostedSurface.js";
import GlassSurface from "./GlassSurface.js";
import LiquidAlloy from "./LiquidAlloy.js";
import PaintedSurface from "./PaintedSurface.js";
import PowderForceSurface from "./PowderForceSurface.js";
import PowderGradientMap from "./PowderGradientMap.js";
import ReferencePresets from "./ReferencePresets.js";
import SpiritSurface from "./SpiritSurface.js";
import { isReferencePreset } from "./NimbusSettings.mjs";

const POWDER_PRESETS = ["powderPearl", "powderRose", "powderChampagne", "powderScale"];

export default class HaloSurface {
    constructor(halo, backdrop, effectScale) {
        this.backdrop = backdrop;
        this.halo = halo;
        this.effectScale = effectScale;
        this.coreColor = uniform(new Color());
        this.edgeColor = uniform(new Color());
        this.baseColor = uniform(new Color());
        this.shadeColor = uniform(new Color());
        this.reflectionColor = uniform(new Color());
        this.falloff = uniform(1);
        this.glowIntensity = uniform(1);
        this.surfaceWeight = uniform(0);
        this.roughness = uniform(0.5);
        this.reflectionStrength = uniform(1);
        this.shadeStrength = uniform(1);
        this.keyDirection = uniform(new Vector3());
        this.stripNormal = uniform(new Vector3());
        this.arcAxis = uniform(new Vector3());
        this.liquidAlloy = new LiquidAlloy();
        this.referencePresets = new ReferencePresets();
        this.studio = this.studioSurface(halo.radius);
        this.liquid = this.liquidAlloy.surfaceNode();
        this.referencePresets.setup();
    }

    studioSurface(radius) {
        const normalDotView = dot(normalView, viewDirection);
        const facing = abs(normalDotView).min(1);
        const emission = mix(this.edgeColor, this.coreColor, pow(facing, this.falloff)).mul(this.glowIntensity);

        // The broad reflected key and elongated strip follow the material relief.
        const reflected = normalView.mul(normalDotView.mul(2)).sub(viewDirection);
        const key = dot(reflected, this.keyDirection).mul(0.5).add(0.5);
        const broad = smoothstep(0.14, 0.90, key);
        const alongRing = abs(dot(positionLocal, this.arcAxis).div(radius));
        const brightArcs = smoothstep(0.12, 0.91, alongRing);
        const studioTone = pow(broad.mul(0.58).add(brightArcs.mul(0.42)), 1.65);
        const tone = mix(1, studioTone, this.shadeStrength);
        const body = mix(this.shadeColor, this.baseColor, tone);
        const width = this.roughness.mul(0.48).add(0.045);
        const strip = smoothstep(width.mul(0.18), width, abs(dot(reflected, this.stripNormal)))
            .oneMinus().mul(smoothstep(0.12, 0.72, key));
        const continuousStrip = strip.mul(mix(0.54, 1, brightArcs));
        const highlight = this.reflectionColor.mul(broad.mul(0.25).add(continuousStrip.mul(0.88)))
            .mul(this.reflectionStrength);
        const reflectiveSurface = body.add(highlight).add(emission.mul(0.32));
        return mix(emission, reflectiveSurface, this.surfaceWeight);
    }

    deactivate() {
        this.force?.deactivate();
        this.spirit?.deactivate();
        this.fieldLines?.deactivate();
        this.powder?.deactivate();
        this.gradientPowder?.deactivate();
    }

    refresh(preset, settings, geometry) {
        const usesForce = preset === "force" || preset === "forceSoft";
        if (!usesForce) this.force?.deactivate();
        if (preset !== "spirit") this.spirit?.deactivate();
        if (!POWDER_PRESETS.includes(preset)) this.powder?.deactivate();
        if (preset !== "powderGradient") this.gradientPowder?.deactivate();
        if (preset === "field") {
            this.fieldLines ??= new FieldLines(this.halo);
            return this.fieldLines.refresh(settings, this.halo.mesh, geometry);
        }
        this.fieldLines?.deactivate();
        if (isReferencePreset(preset)) return this.referencePresets.refresh(preset, settings);
        if (preset === "glass") {
            this.glass ??= new GlassSurface(this.backdrop);
            return this.glass.refresh(settings, geometry);
        }
        if (preset === "painted") {
            this.painted ??= new PaintedSurface(this.backdrop);
            return this.painted.refresh(settings, geometry);
        }
        if (preset === "frosted") {
            this.frosted ??= new GlassSurface(this.backdrop, new FrostedFinish());
            return this.frosted.refresh(settings, geometry);
        }
        if (usesForce) {
            this.force ??= new ForceLinesSurface(this.halo);
            return this.force.refresh(settings, geometry);
        }
        if (POWDER_PRESETS.includes(preset)) {
            this.powder ??= new PowderForceSurface(this.backdrop, null, this.effectScale);
            return this.powder.refresh(settings, geometry);
        }
        if (preset === "powderGradient") {
            this.gradientPowder ??= new PowderForceSurface(this.backdrop, new PowderGradientMap());
            return this.gradientPowder.refresh(settings, geometry);
        }
        if (preset === "spirit") {
            this.spirit ??= new SpiritSurface(this.halo);
            return this.spirit.refresh(settings, geometry);
        }
        if (preset === "liquid") {
            this.liquidAlloy.refresh(settings, geometry);
            return { color: this.liquid };
        }

        this.coreColor.value.set(settings.coreColor);
        this.edgeColor.value.set(settings.edgeColor);
        this.baseColor.value.set(settings.baseColor);
        this.shadeColor.value.set(settings.shadeColor);
        this.reflectionColor.value.set(settings.reflectionColor);
        this.falloff.value = settings.falloff;
        this.glowIntensity.value = settings.glowIntensity;
        this.surfaceWeight.value = settings.surfaceWeight;
        this.roughness.value = settings.roughness;
        this.reflectionStrength.value = settings.reflectionStrength;
        this.shadeStrength.value = settings.shadeStrength;
        const angle = settings.reflectionAngle * Math.PI / 180;
        this.keyDirection.value.set(Math.sin(angle) * 0.83, 0.52, Math.cos(angle) * 0.83).normalize();
        this.stripNormal.value.set(Math.sin(angle) * 0.62, 0.88, 0.29).normalize();
        this.arcAxis.value.set(Math.cos(angle), Math.sin(angle), 0);
        return { color: this.studio };
    }
}
