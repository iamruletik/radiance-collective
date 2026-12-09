import {
    At as Vector2,
    B as smoothstep,
    C as max,
    H as step,
    K as uniform,
    T as mix,
    Y as vec2,
    Z as vec4,
    a as If,
    bt as Raycaster,
    et as NodeMaterial,
    nt as QuadMesh,
    i as Fn,
    p as cos,
    screenUV,
    z as sin,
} from "./three.tsl-DzeAb1E3.js";
import { compositeHalo } from "./HaloComposite.js";

const BLUR_TAPS = [
    [0, 0, 0.36],
    [-1, 0, 0.115], [1, 0, 0.115], [0, -1, 0.115], [0, 1, 0.115],
    [-1, -1, 0.045], [-1, 1, 0.045], [1, -1, 0.045], [1, 1, 0.045],
];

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

        window.addEventListener("pointermove", ({ target, pointerType, clientX, clientY }) => {
            const isPointer = pointerType === "mouse" || pointerType === "pen";
            this.mouse = isPointer && !target.closest?.("[data-lenis-prevent]")
                ? { x: clientX, y: clientY }
                : null;
        }, { passive: true });
        window.addEventListener("pointerout", ({ relatedTarget }) => {
            if (!relatedTarget) this.mouse = null;
        });
        window.addEventListener("blur", () => { this.mouse = null; });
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
    }

    update(delta) {
        if (!this.active) return;
        const { canvas, camera } = this.stage;
        const { width, height, left, top } = canvas.getBoundingClientRect();
        this.screen.value.set(Math.max(1, width), Math.max(1, height));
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
    }

    setup(scenePass, haloPass, bloom, lightPlaneVisible, footerBloom, premultipliedSurface, compositeOptions, shadowAt, separateShadow, backdropBloom) {
        const scene = scenePass.getTextureNode();
        const sceneDepth = scenePass.getTextureNode("depth");
        const halo = haloPass.getTextureNode();
        const haloDepth = haloPass.getTextureNode("depth");
        const bloomTexture = bloom.getTextureNode();
        this.bloom = bloom;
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
            const shadow = shadowAt(mix(uv, source, this.gasShadow));
            return compositeHalo(surface, alpha, glow, shadow, sourceDepth, separateShadow, backdropBloom, spill);
        })();
        Object.assign(composite, compositeOptions);
        this.output = new QuadMesh(composite);
    }
}
