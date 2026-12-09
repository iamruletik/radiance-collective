import {
    C as max,
    H as step,
    K as uniform,
    M as pass,
    P as positionLocal,
    T as mix,
    X as vec3,
    c as abs,
    et as NodeMaterial,
    jt as Vector3,
    nt as QuadMesh,
    w as min,
} from "./three.tsl-DzeAb1E3.js";
import { createBloom } from "./TestLook-i0-cJM7A.js";
import { backgroundLuminance, displayedBackground } from "./NimbusSettings.mjs";
import GlassBackdrop from "./GlassBackdrop.js";
import { compositeHalo } from "./HaloComposite.js";
import HaloPostEffects from "./HaloPostEffects.js";
import HaloShadow from "./HaloShadow.js";
import SmoothHaloShadow from "./SmoothHaloShadow.js";
import ProjectsEngraving from "./ProjectsEngraving.js";
import HaloSurface from "./HaloSurface.js";
import { scrollMetalSettings, supportsScrollMetals } from "./ScrollMetals.js";

const HALO_BLOOM_LAYER = 1;
const CUSTOM_BLENDING = 5;
const ONE_FACTOR = 201;
const ONE_MINUS_SRC_ALPHA_FACTOR = 205;
const METAL_ORDER = [null, "copper", "silver", "gold"];
const METAL_EASINGS = {
    linear: t => t,
    easeIn: t => t ** 3,
    easeOut: t => 1 - (1 - t) ** 3,
    easeInOut: t => t * t * (3 - 2 * t),
};

export default class HaloGlow {
    constructor(stage, halo, appearance, preview) {
        this.stage = stage;
        this.halo = halo;
        this.appearance = appearance;
        this.preview = preview;
        this.clientMetal = null;
        this.clientsEnlarged = false;
        this.projectsActive = false;
        this.projectsBurn = uniform(0);
        this.projectsFront = halo.sweep(this.projectsBurn);
        halo.projectsFront = this.projectsFront;
        this.shadow = new HaloShadow(stage);
        this.effectScale = uniform(1);
        this.heroOffset = new Vector3();
        this.heroForward = new Vector3();
        this.cameraSpaceCenter = new Vector3();
        this.smoothShadow = new SmoothHaloShadow(stage, halo, this.effectScale);
        this.separateShadow = uniform(0);
        this.backdropBloom = uniform(0);
        this.engraving = new ProjectsEngraving(halo);
        this.visibleMetal = null;
        this.scrollMetalPreset = null;
        this.transition = null;
        this.metalSweepProgress = uniform(0);
        this.metalSweepReverse = uniform(0);
        this.baseExposure = uniform(1);
        this.incomingExposure = uniform(1);
        this.footerExposure = uniform(1);
        this.footerBloom = uniform(1);
        this.lightPlaneVisible = uniform(0);
        // 1 while the active surface hands over properly premultiplied colour (13 spirit).
        this.premultipliedSurface = uniform(0);
        this.backdrop = new GlassBackdrop(stage, halo);
        this.glassActive = false;
        this.baseMaterial = new HaloSurface(halo, this.backdrop, this.effectScale);
        this.incomingMaterial = new HaloSurface(halo, this.backdrop, this.effectScale);
    }

    setup() {
        const { renderer, scene, camera } = this.stage;
        const { material, mesh } = this.halo;

        material.colorNode = vec3(0);

        // Slider meshes stay on their original layer. Only the Halo feeds the bloom pass.
        const Layers = mesh.layers.constructor;
        const haloLayers = new Layers();
        haloLayers.set(HALO_BLOOM_LAYER);
        mesh.layers.enable(HALO_BLOOM_LAYER);
        const scenePass = pass(scene, camera);
        const haloPass = pass(scene, camera).setLayers(haloLayers);
        const sceneColor = scenePass.getTextureNode();
        const haloColor = haloPass.getTextureNode();
        this.bloom = createBloom(haloColor);
        this.bloom.spreadScale = this.effectScale;

        // Keep the glow on the Halo and transparent canvas, away from the slider artwork.
        const depthDifference = abs(scenePass.getViewZNode().sub(haloPass.getViewZNode()));
        const visibleHalo = haloColor.a.mul(step(depthDifference, 0.05));
        const bloomMask = min(sceneColor.a.oneMinus().add(visibleHalo), 1);
        const glow = this.bloom.rgb.mul(bloomMask).mul(this.footerBloom);
        const haloDepth = haloPass.getTextureNode("depth");
        const shadowMask = this.shadow.layer(haloColor, haloDepth);
        const shadowAt = point => shadowMask.add(this.smoothShadow.layer(point));
        // Layered translucent surfaces (13) pass through their premultiplied color.
        const surface = mix(sceneColor.rgb.mul(sceneColor.a), sceneColor.rgb,
            max(this.lightPlaneVisible, this.premultipliedSurface));
        const composite = new NodeMaterial();
        composite.fragmentNode = compositeHalo(surface, sceneColor.a, glow, shadowAt(), haloDepth.r,
            this.separateShadow, this.backdropBloom);
        const compositeOptions = {
            transparent: true,
            depthTest: false,
            depthWrite: false,
            blending: CUSTOM_BLENDING,
            blendSrc: ONE_FACTOR,
            blendDst: ONE_MINUS_SRC_ALPHA_FACTOR,
        };
        Object.assign(composite, compositeOptions);
        const output = new QuadMesh(composite);
        this.effects = new HaloPostEffects(this.stage, mesh, HALO_BLOOM_LAYER, this.effectScale);
        this.effects.setup(scenePass, haloPass, this.bloom, this.lightPlaneVisible, this.footerBloom,
            this.premultipliedSurface, compositeOptions, shadowAt, this.separateShadow, this.backdropBloom);
        const renderScene = this.stage.renderScene;
        this.stage.renderScene = () => {
            // Scene startup can leave an offscreen target bound during shader compilation.
            if (renderer.getRenderTarget() === null) {
                // Glass refracts what is behind it, so that is drawn before the frame.
                if (this.glassActive) this.backdrop.render();
                this.smoothShadow.render();
                (this.effects.active ? this.effects.output : output).render(renderer);
            } else renderScene();
        };
        this.resize();
        this.refresh();
    }

    resize() {
        this.shadow.resize();
    }

    refresh() {
        const { preset, scrollMetals } = this.appearance.material;
        const useClientsLook = this.clientsEnlarged && this.appearance.clientsLook.enabled;
        const useProjectsLook = this.projectsActive;
        const activePreset = useClientsLook ? "force" : preset;
        const scrollMetalPreset = !useProjectsLook && !useClientsLook && scrollMetals
            && supportsScrollMetals(preset) ? preset : null;
        if (scrollMetalPreset !== this.scrollMetalPreset) {
            this.scrollMetalPreset = scrollMetalPreset;
            this.visibleMetal = scrollMetalPreset ? this.clientMetal : null;
            this.transition = null;
        }
        const metal = this.visibleMetal;
        if (metal) this.stage.canvas.dataset.nimbusMetal = metal;
        else delete this.stage.canvas.dataset.nimbusMetal;

        const geometry = this.appearance.geometry;
        const inHero = document.body.hasAttribute("data-nimbus-hero-active");
        const luminance = backgroundLuminance(displayedBackground(this.appearance, this.preview, inHero));
        this.baseSettings = useClientsLook ? this.appearance.clientsForce : scrollMetalSettings(this.appearance, preset, metal);
        let base;
        if (useProjectsLook) {
            this.baseMaterial.deactivate();
            this.incomingMaterial.deactivate();
            base = { color: this.engraving.color, unlit: true };
        } else {
            base = this.baseMaterial.refresh(activePreset, this.baseSettings, geometry);
        }
        this.useSmoothShadow = activePreset === "forceSoft" || Boolean(base.smoothShadow);
        this.separateShadow.value = activePreset === "field" || this.useSmoothShadow ? 1 : 0;
        this.backdropBloom.value = 1 - luminance;
        if (this.useSmoothShadow) this.smoothShadow.refresh(this.baseSettings);
        else this.shadow.refresh(this.baseSettings);
        this.advanceSurface = base.advance;
        this.effects.refresh(useProjectsLook ? {} : this.baseSettings, base.interactionMesh);
        // Surfaces that refract the page behind them (08 glass, 09 painted, 10 frosted) need it redrawn.
        this.glassActive = Boolean(base.backdrop);
        this.premultipliedSurface.value = base.premultiplied ? 1 : 0;
        this.baseExposure.value = 1 - luminance * (this.baseSettings.lightBackgroundContrast ?? 0) * 0.65;

        let incoming = null;
        if (scrollMetalPreset) {
            const target = this.transition ? this.transition.target : metal;
            this.nextSettings = scrollMetalSettings(this.appearance, preset, target);
            incoming = this.incomingMaterial.refresh(preset, this.nextSettings, geometry);
            this.incomingExposure.value = 1 - luminance * (this.nextSettings.lightBackgroundContrast ?? 0) * 0.65;
        } else {
            this.nextSettings = this.baseSettings;
        }

        const incomingSurface = incoming?.color ?? null;
        if (base.color !== this.activeSurface || incomingSurface !== this.activeIncoming) {
            this.applySurfaces(base, incoming);
            this.activeSurface = base.color;
            this.activeIncoming = incomingSurface;
        }
        this.updateSweep();
        this.updateProjectsShadow();
    }

    applySurfaces(base, incoming) {
        const { material, reveal } = this.halo;
        const preloader = this.halo.sweep(reveal.progress);
        let color = base.color.mul(this.baseExposure);
        let opacity = base.opacity ?? null;
        // Glass is opaque where it absorbs, so it stays hidden until the preloader reveals it.
        if (opacity && base.maskOpacity) opacity = opacity.mul(preloader.covered);
        let edge = preloader.edge;

        if (incoming) {
            const front = this.halo.sweep(this.metalSweepProgress);
            const incomingWeight = mix(front.covered, front.covered.oneMinus(), this.metalSweepReverse);
            // Every fragment belongs to the old or new finish. Only the border blends them.
            color = mix(color, incoming.color.mul(this.incomingExposure), incomingWeight);
            if (opacity) opacity = mix(opacity, incoming.opacity, incomingWeight);
            edge = edge.add(front.edge.mul(preloader.covered));
        }

        // Refracted page content keeps its own brightness; only the light the surface adds dims.
        const backdrop = base.backdrop ? base.backdrop.mul(preloader.covered) : vec3(0);
        const { covered: burnt, edge: burnEdge } = this.projectsFront;
        const burning = burnEdge.mul(preloader.covered);
        const light = reveal.edgeColor.mul(reveal.edgeIntensity);
        let surface = color.mul(this.footerExposure).mul(preloader.covered).add(backdrop).add(light.mul(edge));
        const surfaceOpacity = opacity ? mix(opacity, 1, max(burnt, burning)) : null;
        if (opacity) {
            // Preserve the original light as the burn makes translucent fragments opaque.
            const keepLight = opacity.div(surfaceOpacity.max(0.0001));
            surface = surface.mul(base.premultiplied ? keepLight : keepLight.mul(keepLight));
        }
        material.emissiveNode = base.unlit ? base.color
            : mix(surface, this.engraving.color, burnt).add(light.mul(burning));
        material.opacityNode = surfaceOpacity;
        material.transparent = opacity !== null;
        // Collapse Spirit's soft envelope back to the torus as the surface burns to black.
        material.positionNode = base.position ? mix(base.position, positionLocal, this.projectsBurn) : null;
        material.depthWrite = base.depthWrite ?? true;
        material.needsUpdate = true;
    }

    setClientsEnlarged(active) {
        if (active === this.clientsEnlarged) return;
        this.clientsEnlarged = active;
        if (this.appearance.clientsLook.enabled) this.refresh();
    }

    setProjectsBurn(progress) {
        if (progress === this.projectsBurn.value) return;
        this.projectsBurn.value = progress;
        const complete = progress === 1;
        if (complete === this.projectsActive) {
            this.updateProjectsShadow();
            return;
        }
        this.projectsActive = complete;
        this.refresh();
    }

    updateProjectsShadow() {
        const opacity = (this.baseSettings.haloShadowOpacity ?? 0) * (1 - this.projectsBurn.value);
        this.shadow.opacity.value = this.useSmoothShadow ? 0 : opacity;
        this.smoothShadow.opacity.value = this.useSmoothShadow ? opacity : 0;
    }

    setClientMetal(metal) {
        this.clientMetal = metal;
    }

    updateEffectScale() {
        this.effectScale.value = 1;
        if (this.projectsActive || !this.baseSettings.relativeEffects) return;
        const pose = this.getHeroPose?.();
        if (!pose) return;

        const { camera, settings } = this.stage;
        const { cameraX, cameraHeight, cameraZ, targetX, targetY, targetZ, lens } = settings;
        const forward = this.heroForward.set(targetX - cameraX, targetY - cameraHeight, targetZ - cameraZ);
        if (forward.lengthSq() < 0.000001) forward.set(0, -1, 0);
        const heroDepth = this.heroOffset
            .set((pose.positionX ?? 0) - cameraX, pose.positionY - cameraHeight, pose.positionZ - cameraZ)
            .dot(forward.normalize());
        camera.updateMatrixWorld();
        const { mesh } = this.halo;
        const currentDepth = -mesh.getWorldPosition(this.cameraSpaceCenter).applyMatrix4(camera.matrixWorldInverse).z;
        if (heroDepth <= 0 || currentDepth <= 0) return;

        // The torus diameter and viewport height cancel when comparing projected widths.
        // Compare magnification at the center to keep a flip from stretching the effect.
        const heroScale = this.appearance.geometry.haloScale * (pose.scale ?? 1);
        const heroProjection = (pose.lens ?? lens) / 12;
        const ratio = (mesh.scale.x / heroScale) * (camera.projectionMatrix.elements[5] / heroProjection)
            * (heroDepth / currentDepth);
        this.effectScale.value = Math.max(0.02, Math.min(16, ratio));
    }

    update(delta) {
        this.updateEffectScale();
        this.advanceSurface?.(delta, this.effects);
        this.effects.update(delta);
        if (!this.scrollMetalPreset) return;
        if (!this.transition) {
            if (this.visibleMetal === this.clientMetal) return;
            this.transition = {
                target: this.clientMetal,
                reverse: METAL_ORDER.indexOf(this.clientMetal) < METAL_ORDER.indexOf(this.visibleMetal),
                time: 0,
                ease: METAL_EASINGS[this.appearance.material.scrollMetalEasing],
            };
            this.refresh();
        }

        // Retrace the same border if the scroll reverses mid-sweep. A skipped card
        // leaves the active sweep intact and its replacement is the latest request.
        const forward = this.clientMetal !== this.visibleMetal;
        const motion = delta / this.appearance.material.scrollMetalDuration;
        const time = this.transition.time + (forward ? motion : -motion);
        if (time >= 1 || time <= 0) {
            if (forward && time >= 1) this.visibleMetal = this.transition.target;
            this.transition = null;
            this.refresh();
            return;
        }
        this.transition.time = time;
        this.updateSweep();
    }

    updateSweep() {
        const coverage = this.transition ? this.transition.ease(this.transition.time) : 0;
        const reverse = this.transition?.reverse ?? false;
        this.metalSweepProgress.value = reverse ? 1 - coverage : coverage;
        this.metalSweepReverse.value = reverse ? 1 : 0;
        const { baseSettings, nextSettings } = this;
        const bloomStrength = this.projectsActive ? 0
            : baseSettings.bloomStrength + (nextSettings.bloomStrength - baseSettings.bloomStrength) * coverage;
        this.effects.baseBloom.value = bloomStrength;
        this.bloom.strength.value = this.effects.active ? 1 : bloomStrength;
        this.bloom.radius.value = baseSettings.bloomRadius + (nextSettings.bloomRadius - baseSettings.bloomRadius) * coverage;
        this.bloom.threshold.value = baseSettings.bloomThreshold + (nextSettings.bloomThreshold - baseSettings.bloomThreshold) * coverage;
        this.bloom.smoothWidth.value = baseSettings.bloomSoftKnee ?? 0.01;
    }

    setFooterLighting(landing, lightVisible) {
        this.footerExposure.value = 1 - landing * 0.42;
        this.footerBloom.value = 1 - landing * 0.82;
        this.lightPlaneVisible.value = lightVisible ? 1 : 0;
    }

}
