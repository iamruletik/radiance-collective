import { Vector2, Scene, MeshBasicNodeMaterial, RenderTarget, Color, HalfFloatType, NodeMaterial, Mesh, QuadMesh, RendererUtils } from 'three/webgpu'
import { smoothstep, uv, uniform, texture, vec3, vec2, vec4, If, Fn, screenUV } from 'three/tsl'

const MAX_SIGMA = 5;
const SAMPLE_PAIRS = Math.ceil(MAX_SIGMA * 3 / 2) + 1;

export default class SmoothHaloShadow {
    constructor(stage, halo, effectScale) {
        this.stage = stage;
        this.halo = halo;
        this.effectScale = effectScale;
        this.color = uniform(new Color());
        this.opacity = uniform(0);
        this.offset = uniform(new Vector2());
        this.screen = uniform(new Vector2(1, 1));
        this.size = uniform(new Vector2(1, 1));
        this.strength = uniform(1);
        this.pairs = Array.from({ length: SAMPLE_PAIRS }, () => uniform(new Vector2()));

        const target = (name, options = { type: HalfFloatType }) => {
            const buffer = new RenderTarget(1, 1, { depthBuffer: false, ...options });
            buffer.texture.name = name;
            return buffer;
        };
        this.mask = target("Halo Shadow Silhouette", { samples: 4 });
        this.horizontal = target("Halo Shadow Horizontal");
        this.blurred = target("Halo Shadow Vertical");
        this.scene = new Scene();
        // All visible faces write the same unlit value. The actual material is rendered separately.
        this.proxy = new Mesh(halo.mesh.geometry, new MeshBasicNodeMaterial({
            color: 0xffffff, toneMapped: false, depthTest: false, depthWrite: false, side: 2,
        }));
        this.proxy.matrixAutoUpdate = false;
        this.proxy.frustumCulled = false;
        this.scene.add(this.proxy);
        this.horizontalPass = this.makeBlur(this.mask, vec2(1, 0));
        this.verticalPass = this.makeBlur(this.horizontal, vec2(0, 1));
    }

    makeBlur(source, direction) {
        const tex = texture(source.texture);
        const material = new NodeMaterial({ depthTest: false, depthWrite: false, toneMapped: false });
        material.fragmentNode = Fn(() => {
            const axis = direction.div(this.size).toVar();
            const pixel = uv();
            const alpha = tex.sample(pixel).r.mul(this.strength).toVar();
            for (const pair of this.pairs) {
                If(pair.y.greaterThan(0), () => {
                    const d = axis.mul(pair.x).toVar();
                    alpha.addAssign(tex.sample(pixel.add(d)).r.add(tex.sample(pixel.sub(d)).r).mul(pair.y));
                });
            }
            return vec4(vec3(alpha), 1);
        })();
        return new QuadMesh(material);
    }

    refresh(settings) {
        this.color.value.set(settings.haloShadowColor);
        this.offset.value.set(settings.haloShadowX, settings.haloShadowY);
        this.sigma = settings.haloShadowSoftness;
        this.relative = settings.relativeEffects;
    }

    fit() {
        const { clientWidth, clientHeight } = this.stage.canvas;
        const width = Math.max(clientWidth, 1);
        const height = Math.max(clientHeight, 1);
        this.screen.value.set(width, height);
        const screenSigma = this.sigma * this.effectScale.value;
        const resolution = Math.min(1, MAX_SIGMA / screenSigma);
        // Keep the relative blur continuous without reallocating its render targets on each frame.
        const scale = this.relative ? 2 ** Math.floor(Math.log2(resolution)) : resolution;
        const w = Math.max(1, Math.ceil(width * scale));
        const h = Math.max(1, Math.ceil(height * scale));
        if (this.mask.width !== w || this.mask.height !== h) {
            for (const target of [this.mask, this.horizontal, this.blurred]) target.setSize(w, h);
            this.size.value.set(w, h);
        }
        const sigma = screenSigma * scale;
        if (sigma === this.kernelSigma) return;
        this.kernelSigma = sigma;

        // Pair adjacent samples through hardware bilinear filtering, down to individual texels.
        // Downsampling for large radii keeps the kernel dense without multiplying per-frame cost.
        const radius = Math.ceil(3 * sigma);
        const kernel = Array.from({ length: radius + 1 }, (_, i) => Math.exp(-0.5 * (i / sigma) ** 2));
        const normalization = kernel[0] + 2 * kernel.slice(1).reduce((sum, value) => sum + value, 0);
        this.strength.value = kernel[0] / normalization;
        for (const [j, pair] of this.pairs.entries()) {
            const i = 2 * j + 1;
            const left = kernel[i] ?? 0;
            const right = kernel[i + 1] ?? 0;
            const weight = left + right;
            pair.value.set(weight > 0 ? i + right / weight : 0, weight / normalization);
        }
    }

    render() {
        const { mesh, reveal } = this.halo;
        if (!mesh.visible || this.opacity.value === 0 || reveal.progress.value * this.halo.sliderSweep.value <= 0) return;
        this.fit();
        mesh.updateWorldMatrix(true, false);
        this.proxy.geometry = mesh.geometry;
        this.proxy.matrix.copy(mesh.matrixWorld);
        this.proxy.matrixWorldNeedsUpdate = true;
        const { renderer, camera } = this.stage;
        this.savedState = RendererUtils.resetRendererState(renderer, this.savedState);
        try {
            renderer.setClearColor(0x000000, 0);
            renderer.setRenderTarget(this.mask);
            renderer.clear();
            renderer.render(this.scene, camera);
            renderer.setRenderTarget(this.horizontal);
            this.horizontalPass.render(renderer);
            renderer.setRenderTarget(this.blurred);
            this.verticalPass.render(renderer);
        } finally {
            RendererUtils.restoreRendererState(renderer, this.savedState);
        }
    }

    layer(uv = screenUV) {
        const mask = texture(this.blurred.texture);
        const reveal = smoothstep(0.12, 0.9, this.halo.revealProgress);
        return Fn(() => {
            const alpha = vec4(0).a.toVar();
            If(this.opacity.mul(reveal).greaterThan(0), () => {
                const point = uv.sub(this.offset.mul(this.effectScale).div(this.screen));
                // UVs outside the rendered mask contribute no silhouette.
                const inside = point.x.greaterThanEqual(0).and(point.x.lessThanEqual(1))
                    .and(point.y.greaterThanEqual(0)).and(point.y.lessThanEqual(1));
                If(inside, () => {
                    alpha.assign(mask.sample(point).r.mul(this.opacity).mul(reveal));
                });
            });
            return vec4(this.color.mul(alpha), alpha);
        })();
    }

    destroy() {
        this.proxy.material.dispose();
        this.horizontalPass.material.dispose();
        this.verticalPass.material.dispose();
        this.mask.dispose();
        this.horizontal.dispose();
        this.blurred.dispose();
    }
}
