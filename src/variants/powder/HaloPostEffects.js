import { Color, Vector2, Raycaster, NodeMaterial, QuadMesh } from 'three/webgpu'
import { getViewPosition, color, smoothstep, max, step, uniform, mix, vec2, vec3, vec4, If, Fn, cos, floor, screenCoordinate, screenSize, screenUV, sin } from 'three/tsl'
import GaussianBlurNode from 'three/addons/tsl/display/GaussianBlurNode.js'
import { compositeHalo } from "./HaloComposite.js";

const BLUR_TAPS = [
    [0, 0, 0.36],
    [-1, 0, 0.115], [1, 0, 0.115], [0, -1, 0.115], [0, 1, 0.115],
    [-1, -1, 0.045], [-1, 1, 0.045], [1, -1, 0.045], [1, 1, 0.045],
];
const INDIGO_BLUR_KERNEL = 9;
const INDIGO_BLUR_REACH = 2 + 2 * INDIGO_BLUR_KERNEL;
const INDIGO_BLUR_RESOLUTION = 0.5;
const MIN_HOVER_AMOUNT = 0.001;
const HALFTONE_LIGHT_COLOR = "#999999";
const HALFTONE_LIGHT_MIX = 0.7;
const HALFTONE_INK_LEVEL = 0.76;
const HALFTONE_TONE_RANGE = [0.025, 0.35];
const HALFTONE_RADIUS_RANGE = [0.025, 0.69];
const HALFTONE_EDGE_SOFTNESS = 0.09;
const LUMINANCE_WEIGHTS = vec3(0.2126, 0.7152, 0.0722);

class IndigoHoverBlur extends GaussianBlurNode {
    constructor(input, stepSize, hoverAmount) {
        super(input, stepSize, INDIGO_BLUR_KERNEL, { resolutionScale: INDIGO_BLUR_RESOLUTION });
        this.hoverAmount = hoverAmount;
    }

    updateBefore(frame) {
        if (this.hoverAmount.value > MIN_HOVER_AMOUNT) super.updateBefore(frame);
    }
}

export default class HaloPostEffects {
    constructor(stage, mesh, haloLayer, effectScale) {
        this.stage = stage;
        this.mesh = mesh;
        this.haloLayer = haloLayer;
        this.effectScale = effectScale;
        this.active = false;
        this.mouse = null;
        this.raycaster = new Raycaster();
        this.raycaster.layers.set(haloLayer);
        this.ndc = new Vector2();
        this.hits = [];
        this.screen = uniform(new Vector2(1, 1));
        this.cursor = uniform(new Vector2());
        this.overallBlur = uniform(0);
        this.baseBloom = uniform(0);
        this.bloomAmount = uniform(0);
        this.bloomRadius = uniform(1);
        this.bloomFalloff = uniform(0.65);
        this.bloomOnSurface = uniform(1);
        // Share of the hover bloom allowed to spill past the mesh (only presets that set it).
        this.bloomSpill = uniform(0);
        this.gasAmount = uniform(0);
        this.gasRadius = uniform(1);
        this.gasPush = uniform(0);
        this.gasTurbulence = uniform(0);
        this.gasPhase = uniform(0);
        this.gasShadow = uniform(0);
        this.indigoBlurStep = uniform(0);
        this.hoverWash = uniform(0);
        this.hoverWashColor = uniform(new Color());
        this.hoverShadowColor = uniform(new Color());
        this.hoverShadowOpacity = uniform(0);
        this.hoverShadowY = uniform(0);
        this.halftoneSize = uniform(0);

        this.pointerEvents = new AbortController();
        const { signal } = this.pointerEvents;
        window.addEventListener("pointermove", ({ target, pointerType, clientX, clientY }) => {
            const isPointer = pointerType === "mouse" || pointerType === "pen";
            this.mouse = isPointer && !target.closest?.("[data-lenis-prevent]")
                ? { x: clientX, y: clientY }
                : null;
        }, { passive: true, signal });
        window.addEventListener("pointerout", ({ relatedTarget }) => {
            if (!relatedTarget) this.mouse = null;
        }, { signal });
        window.addEventListener("blur", () => { this.mouse = null; }, { signal });
    }

    refresh(settings, interactionMesh = null) {
        this.settings = settings;
        if (this.interactionMesh && this.interactionMesh !== interactionMesh) this.interactionMesh.visible = false;
        this.interactionMesh = interactionMesh;
        const active = Boolean(settings.effectBlur || settings.hoverBloom || settings.cursorGas);
        this.mesh.traverse(object => {
            if (object.layers.isEnabled(this.haloLayer)) {
                if (active) object.layers.disable(0);
                else object.layers.enable(0);
            }
        });
        if (interactionMesh) {
            interactionMesh.layers.set(this.haloLayer);
            interactionMesh.visible = active;
        }
        this.active = active;
        if (!settings.hoverBloom) this.bloomAmount.value = 0;
        if (!settings.cursorGas) this.gasAmount.value = 0;
        if (!active) return;
        this.overallBlur.value = settings.effectBlur ?? 0;
        this.bloomRadius.value = settings.hoverBloomRadius;
        this.bloomFalloff.value = settings.hoverBloomFalloff;
        this.bloomOnSurface.value = settings.hoverBloomOnSurface ?? 1;
        this.bloomSpill.value = settings.hoverBloomSpill ?? 0;
        this.gasRadius.value = settings.cursorGasRadius;
        this.gasPush.value = settings.cursorGasPush;
        this.gasTurbulence.value = settings.cursorGasTurbulence;
        this.gasShadow.value = settings.cursorGasShadow ? 1 : 0;
        this.hoverWash.value = settings.hoverWash ?? 0;
        this.hoverWashColor.value.set(settings.hoverWashColor ?? 0xffffff);
        this.hoverShadowColor.value.set(settings.hoverShadowColor ?? 0);
        this.hoverShadowOpacity.value = settings.hoverShadowOpacity ?? 0;
        this.hoverShadowY.value = settings.hoverShadowY ?? 0;
        this.halftoneSize.value = settings.halftoneSize ?? 0;
        this.output = settings.indigoGrain ? this.indigoOutput : this.standardOutput;
    }

    update(delta, hoverEnabled = true) {
        this.pointerHit = undefined;
        if (!this.active) return;
        const { canvas, camera } = this.stage;
        const { width, height, left, top } = canvas.getBoundingClientRect();
        this.screen.value.set(Math.max(1, width), Math.max(1, height));
        if (!hoverEnabled) {
            this.bloomAmount.value = 0;
            this.gasAmount.value = 0;
            return;
        }
        const s = this.settings;
        let hit = false;
        if ((s.hoverBloom || s.cursorGas) && this.mouse && this.mesh.visible && width && height) {
            const x = this.mouse.x - left;
            const y = this.mouse.y - top;
            if (x >= 0 && y >= 0 && x < width && y < height) {
                camera.updateMatrixWorld();
                const target = this.interactionMesh ?? this.mesh;
                target.updateWorldMatrix(true, false);
                this.ndc.set(x / width * 2 - 1, 1 - y / height * 2);
                this.raycaster.setFromCamera(this.ndc, camera);
                this.hits.length = 0;
                hit = this.raycaster.intersectObject(target, false, this.hits).length > 0;
                this.pointerHit = hit;
                if (hit) this.cursor.value.set(x / width, y / height);
            }
        }
        const approach = (node, target, fade) => {
            node.value += (target - node.value) * (1 - Math.exp(-3 * delta / fade));
            if (node.value < 0.001) node.value = 0;
        };
        if (s.hoverBloom) approach(this.bloomAmount, hit ? s.hoverBloomBoost : 0, s.hoverBloomFade);
        if (s.cursorGas) {
            approach(this.gasAmount, hit ? 1 : 0, s.cursorGasFade);
            this.gasPhase.value = (this.gasPhase.value + Math.min(delta, 0.1) * s.cursorGasSpeed) % (Math.PI * 2);
        }
        if (s.indigoGrain) {
            const pixelsPerCSSPixel = this.stage.renderer.getPixelRatio() * INDIGO_BLUR_RESOLUTION;
            this.indigoBlurStep.value = s.hoverBlur * this.effectScale.value * pixelsPerCSSPixel / INDIGO_BLUR_REACH;
        }
    }

    setup(scenePass, haloPass, bloom, lightPlaneVisible, footerBloom, premultipliedSurface, compositeOptions, shadowAt, separateShadow, backdropBloom) {
        this.bloom = bloom;
        this.indigoBlur = new IndigoHoverBlur(haloPass.getTextureNode(), this.indigoBlurStep, this.gasAmount);
        const buildOutput = (indigo, grainCoverage) => this.createOutput(indigo, scenePass, haloPass, bloom, lightPlaneVisible,
            footerBloom, premultipliedSurface, compositeOptions, shadowAt, separateShadow, backdropBloom, grainCoverage);
        this.standardOutput = buildOutput(false);
        this.buildGrainOutput = coverage => buildOutput(true, coverage);
        this.output = this.standardOutput;
    }

    createOutput(indigo, scenePass, haloPass, bloom, lightPlaneVisible, footerBloom, premultipliedSurface, compositeOptions, shadowAt, separateShadow, backdropBloom, coverageAt) {
        const scene = scenePass.getTextureNode();
        const sceneDepth = scenePass.getTextureNode("depth");
        const halo = haloPass.getTextureNode();
        const haloDepth = haloPass.getTextureNode("depth");
        const bloomTexture = bloom.getTextureNode();
        const composite = new NodeMaterial();
        composite.fragmentNode = Fn(() => {
            const uv = screenUV;
            const delta = uv.sub(this.cursor).mul(this.screen).div(this.effectScale).toVar();
            const distance = delta.length().toVar();
            const influence = smoothstep(this.gasRadius.mul(0.07), this.gasRadius, distance).oneMinus().mul(this.gasAmount).toVar();
            const wave = vec2(sin(delta.y.mul(0.082).add(this.gasPhase.mul(4))),
                cos(delta.x.mul(0.074).sub(this.gasPhase.mul(3))));
            const direction = delta.div(distance.max(3));
            const travel = direction.add(wave.mul(this.gasTurbulence.mul(0.54)))
                .mul(this.gasPush).mul(influence);
            const source = uv.sub(travel.mul(this.effectScale).div(this.screen)).toVar();

            const sample = (point) => {
                const pixel = halo.sample(point).level(0).toVar();
                const depth = haloDepth.sample(point).r;
                const visible = step(depth.sub(0.000005), sceneDepth.r);
                const straightOver = max(lightPlaneVisible, premultipliedSurface);
                const color = pixel.rgb.mul(pixel.a.oneMinus().mul(straightOver).add(pixel.a));
                return vec4(color, pixel.a).mul(visible);
            };
            const subject = vec4(0).toVar();
            if (indigo) {
                const blurVisibility = max(scene.a.oneMinus(), step(haloDepth.r.sub(0.000005), sceneDepth.r));
                const grainCoverage = coverageAt(getViewPosition(uv, haloDepth.r, uniform(this.stage.camera.projectionMatrixInverse))).toVar();
                this.applyIndigoEffects(subject, sample, uv, influence, blurVisibility);
                subject.assign(mix(sample(uv), subject, grainCoverage));
            } else {
                If(this.overallBlur.add(this.gasAmount.mul(this.gasPush)).greaterThan(0.001), () => {
                    const radius = this.overallBlur.add(influence.mul(this.gasPush).mul(0.14));
                    const stepSize = vec2(radius.mul(this.effectScale)).div(this.screen).toVar();
                    for (const [x, y, weight] of BLUR_TAPS) {
                        subject.addAssign(sample(source.add(stepSize.mul(vec2(x, y)))).mul(weight));
                    }
                    subject.mulAssign(influence.mul(this.gasPush).mul(0.003).oneMinus());
                }).Else(() => {
                    subject.assign(sample(uv));
                });
            }

            const centerFade = this.bloomRadius.mul(this.bloomFalloff.oneMinus());
            const hover = smoothstep(centerFade, this.bloomRadius, distance).oneMinus().mul(this.bloomAmount);
            const sourceDepth = haloDepth.sample(source).r;
            const bloomVisible = max(scene.a.oneMinus(), step(sourceDepth.sub(0.000005), sceneDepth.r));
            const bloomLight = bloomTexture.sample(source).level(0).rgb.mul(footerBloom).mul(bloomVisible);
            const glow = bloomLight.mul(this.baseBloom.add(hover.mul(this.bloomOnSurface)));
            const spill = bloomLight.mul(hover).mul(this.bloomSpill);
            const backdrop = scene.rgb.mul(scene.a.oneMinus().mul(lightPlaneVisible).add(scene.a));
            const surface = subject.rgb.add(backdrop.mul(subject.a.oneMinus()));
            const alpha = subject.a.add(scene.a.mul(subject.a.oneMinus()));
            const shadow = shadowAt(mix(uv, source, this.gasShadow)).toVar();
            if (indigo) {
                If(this.gasAmount.greaterThan(MIN_HOVER_AMOUNT), () => {
                    const offset = vec2(0, this.hoverShadowY).mul(this.effectScale).div(this.screen);
                    const coverage = this.indigoBlur.getTextureNode().sample(uv.sub(offset)).level(0).a;
                    const hoverShadow = coverage.mul(influence).mul(this.hoverShadowOpacity);
                    shadow.assign(vec4(this.hoverShadowColor.mul(hoverShadow), hoverShadow)
                        .add(shadow.mul(hoverShadow.oneMinus())));
                });
            }
            return compositeHalo(surface, alpha, glow, shadow, sourceDepth, separateShadow, backdropBloom, spill);
        })();
        Object.assign(composite, compositeOptions);
        return new QuadMesh(composite);
    }

    applyIndigoEffects(subject, sample, uv, influence, blurVisibility) {
        const unblurred = sample(uv).toVar();
        subject.assign(unblurred);
        If(this.gasAmount.greaterThan(MIN_HOVER_AMOUNT), () => {
            const blurred = this.indigoBlur.getTextureNode().sample(uv).level(0).mul(blurVisibility);
            subject.assign(mix(unblurred, blurred, smoothstep(0, 0.9, influence)));
            const coverage = subject.a.toVar();
            const washedColor = mix(subject.rgb, this.hoverWashColor.mul(coverage), this.hoverWash.mul(influence));
            subject.assign(vec4(washedColor, coverage));
        });
        If(subject.a.greaterThan(0.0001), () => {
            const grid = screenCoordinate.xy.div(this.halftoneSize);
            const cellOffset = grid.sub(floor(grid).add(0.5));
            const centerUV = uv.sub(cellOffset.mul(this.halftoneSize).div(screenSize));
            const center = sample(centerUV).toVar();
            const straightColor = subject.rgb.div(subject.a.max(0.0001));
            const centerColor = center.rgb.div(center.a.max(0.0001));
            const tone = mix(straightColor, centerColor, center.a.mul(influence.oneMinus())).dot(LUMINANCE_WEIGHTS);
            const inkAmount = smoothstep(...HALFTONE_TONE_RANGE, tone).oneMinus();
            const radius = mix(...HALFTONE_RADIUS_RANGE, inkAmount).mul(subject.a.sqrt());
            const ink = smoothstep(radius.sub(HALFTONE_EDGE_SOFTNESS).max(0), radius, cellOffset.length()).oneMinus();
            const light = mix(straightColor, color(HALFTONE_LIGHT_COLOR), HALFTONE_LIGHT_MIX);
            const halftone = mix(light, straightColor.mul(HALFTONE_INK_LEVEL), ink);
            const colorPresence = smoothstep(0, 0.01, straightColor.dot(LUMINANCE_WEIGHTS));
            subject.assign(vec4(mix(straightColor, halftone, colorPresence).mul(subject.a), subject.a));
        });
    }

    destroy() {
        this.pointerEvents.abort();
        this.standardOutput.material.dispose();
        this.indigoBlur.dispose();
    }
}
