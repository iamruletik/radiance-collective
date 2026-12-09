import { Vector2, Vector4, RenderTarget, Vector3, DataTexture } from 'three/webgpu'
import { uniform } from 'three/tsl'

const Texture = Object.getPrototypeOf(DataTexture.prototype).constructor;
const SRGB = "srgb";
const LINEAR_FILTER = 1006;
const MAX_SCALE = 1.5;
const BLUR = /blur\(([\d.]+)px\)/;

// What the hollow glass refracts: the page content under the canvas, redrawn into a
// 2D canvas around the halo, and the WebGL scene rendered without the halo.
export default class GlassBackdrop {
    constructor(stage, halo) {
        this.stage = stage;
        this.halo = halo;
        this.target = new RenderTarget(1, 1, { depthBuffer: true });
        this.target.texture.name = "Glass Backdrop";
        this.size = new Vector2();
        this.scale = 1;
        // Screen-space bounds of the redrawn page area, sampled with top-left UVs.
        this.cropUV = uniform(new Vector4(0, 0, 1, 1));
        this.canvas = document.createElement("canvas");
        this.context = this.canvas.getContext("2d");
        this.texture = this.createTexture();
        this.listeners = new Set();
        this.corner = new Vector3();
        this.crop = { left: 0, top: 0, right: 0, bottom: 0 };
        this.previous = null;
        this.descents = new Map();
        this.range = document.createRange();
        this.items = null;
        this.observer = new MutationObserver((records) => {
            if (records.some(({ target }) => !target.parentElement?.closest(".tp-dfwv") && !target.closest?.(".tp-dfwv"))) {
                this.items = null;
            }
        });
        this.observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    }

    createTexture() {
        const texture = new Texture(this.canvas);
        Object.assign(texture, {
            colorSpace: SRGB,
            flipY: false,
            generateMipmaps: false,
            minFilter: LINEAR_FILTER,
            magFilter: LINEAR_FILTER,
        });
        return texture;
    }

    onTexture(listener) {
        this.listeners.add(listener);
        listener(this.texture);
    }

    render() {
        this.resize();
        this.drawPage();
        this.renderScene();
    }

    resize() {
        const { canvas } = this.stage;
        const scale = Math.min(devicePixelRatio, MAX_SCALE);
        const width = Math.max(1, Math.round(canvas.clientWidth * scale));
        const height = Math.max(1, Math.round(canvas.clientHeight * scale));
        this.scale = scale;
        if (this.canvas.width !== width || this.canvas.height !== height) {
            this.canvas.width = width;
            this.canvas.height = height;
            this.previous = null;
            // A texture keeps its GPU size, so a resized canvas needs a new one.
            this.texture.dispose();
            this.texture = this.createTexture();
            for (const listener of this.listeners) listener(this.texture);
        }
        this.stage.renderer.getDrawingBufferSize(this.size);
        if (this.target.width !== this.size.x || this.target.height !== this.size.y) {
            this.target.setSize(this.size.x, this.size.y);
        }
    }

    renderScene() {
        const { renderer, scene, camera } = this.stage;
        const { mesh } = this.halo;
        const visible = mesh.visible;
        const previousTarget = renderer.getRenderTarget();
        mesh.visible = false;
        try {
            renderer.setRenderTarget(this.target);
            renderer.clear();
            renderer.render(scene, camera);
        } finally {
            renderer.setRenderTarget(previousTarget);
            mesh.visible = visible;
        }
    }

    // Screen rectangle around the halo, with room for refracted rays that bend outward.
    updateCrop() {
        const { camera, canvas } = this.stage;
        const { mesh } = this.halo;
        const geometry = mesh.geometry;
        if (!geometry.boundingBox || geometry !== this.geometry) {
            geometry.computeBoundingBox();
            this.geometry = geometry;
        }
        mesh.updateWorldMatrix(true, false);
        camera.updateMatrixWorld();
        const { min, max } = geometry.boundingBox;
        const width = canvas.clientWidth;
        const height = canvas.clientHeight;
        let left = Infinity;
        let top = Infinity;
        let right = -Infinity;
        let bottom = -Infinity;
        let behind = false;
        for (let i = 0; i < 8; i++) {
            this.corner.set(i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z)
                .applyMatrix4(mesh.matrixWorld)
                .applyMatrix4(camera.matrixWorldInverse);
            if (this.corner.z > -camera.near) behind = true;
            this.corner.applyMatrix4(camera.projectionMatrix);
            const x = (this.corner.x * 0.5 + 0.5) * width;
            const y = (0.5 - this.corner.y * 0.5) * height;
            left = Math.min(left, x);
            right = Math.max(right, x);
            top = Math.min(top, y);
            bottom = Math.max(bottom, y);
        }
        if (behind) {
            Object.assign(this.crop, { left: 0, top: 0, right: width, bottom: height });
            return this.crop;
        }
        const margin = Math.max(right - left, bottom - top) * 0.3 + 48;
        this.crop.left = Math.max(0, Math.floor(left - margin));
        this.crop.top = Math.max(0, Math.floor(top - margin));
        this.crop.right = Math.min(width, Math.ceil(right + margin));
        this.crop.bottom = Math.min(height, Math.ceil(bottom + margin));
        return this.crop;
    }

    collect() {
        // Content inside layers stacked above the canvas never sits behind the glass.
        const items = [];
        const visit = (element) => {
            if (element === this.stage.canvas || element.matches("script, style, template, noscript, svg, .tp-dfwv")) return;
            const style = getComputedStyle(element);
            if (style.display === "none") return;
            if (style.position !== "static" && Number(style.zIndex) >= 2) return;
            const texts = [];
            for (const node of element.childNodes) {
                if (node.nodeType !== Node.TEXT_NODE || !node.data.trim()) continue;
                texts.push({ node, words: [...node.data.matchAll(/\S+/g)].map(match => [match.index, match.index + match[0].length, match[0]]) });
            }
            items.push({ element, texts, media: element.tagName === "IMG" || element.tagName === "VIDEO" });
            for (const child of element.children) visit(child);
        };
        for (const child of document.body.children) visit(child);
        this.items = items;
    }

    effects(element, cache) {
        if (!element || element === document.documentElement) return { opacity: 1, blur: 0 };
        let value = cache.get(element);
        if (value) return value;
        const parent = this.effects(element.parentElement, cache);
        const style = getComputedStyle(element);
        const blur = Number(style.filter.match(BLUR)?.[1] ?? 0);
        value = { opacity: parent.opacity * Number(style.opacity), blur: parent.blur + blur };
        cache.set(element, value);
        return value;
    }

    descent(font) {
        let value = this.descents.get(font);
        if (value === undefined) {
            this.context.font = font;
            value = this.context.measureText("Hg").fontBoundingBoxDescent ?? 0;
            this.descents.set(font, value);
        }
        return value;
    }

    drawPage() {
        if (!this.items) this.collect();
        const crop = this.updateCrop();
        const { context: ctx, scale } = this;
        const area = this.previous
            ? {
                left: Math.min(this.previous.left, crop.left),
                top: Math.min(this.previous.top, crop.top),
                right: Math.max(this.previous.right, crop.right),
                bottom: Math.max(this.previous.bottom, crop.bottom),
            }
            : { left: 0, top: 0, right: this.canvas.width / scale, bottom: this.canvas.height / scale };
        this.previous = { ...crop };

        ctx.setTransform(scale, 0, 0, scale, 0, 0);
        ctx.globalAlpha = 1;
        ctx.filter = "none";
        const background = getComputedStyle(document.body).backgroundColor;
        ctx.fillStyle = background === "rgba(0, 0, 0, 0)" ? getComputedStyle(document.documentElement).backgroundColor : background;
        ctx.fillRect(area.left, area.top, area.right - area.left, area.bottom - area.top);
        ctx.save();
        ctx.beginPath();
        ctx.rect(crop.left, crop.top, crop.right - crop.left, crop.bottom - crop.top);
        ctx.clip();

        const cache = new Map();
        const hits = (rect) => rect.width > 0 && rect.height > 0 && rect.right > crop.left && rect.left < crop.right
            && rect.bottom > crop.top && rect.top < crop.bottom;
        for (const { element, texts, media } of this.items) {
            if (!element.isConnected) continue;
            const rect = element.getBoundingClientRect();
            if (!hits(rect)) continue;
            const style = getComputedStyle(element);
            if (style.visibility === "hidden") continue;
            const { opacity, blur } = this.effects(element, cache);
            if (opacity <= 0.003) continue;
            ctx.globalAlpha = opacity;
            ctx.filter = blur > 0 ? `blur(${blur * scale}px)` : "none";

            const background = style.backgroundColor;
            if (background && background !== "rgba(0, 0, 0, 0)" && background !== "transparent") {
                ctx.fillStyle = background;
                ctx.beginPath();
                ctx.roundRect(rect.left, rect.top, rect.width, rect.height, Number.parseFloat(style.borderTopLeftRadius) || 0);
                ctx.fill();
            }
            if (media && (element.complete || element.readyState >= 2)) {
                try { ctx.drawImage(element, rect.left, rect.top, rect.width, rect.height); } catch {}
            }
            if (!texts.length) continue;
            const font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
            const descent = this.descent(font);
            ctx.font = font;
            ctx.fillStyle = style.color;
            ctx.textBaseline = "alphabetic";
            if ("letterSpacing" in ctx) ctx.letterSpacing = style.letterSpacing === "normal" ? "0px" : style.letterSpacing;
            const upper = style.textTransform === "uppercase";
            for (const { node, words } of texts) {
                for (const [start, end, word] of words) {
                    this.range.setStart(node, start);
                    this.range.setEnd(node, end);
                    const box = this.range.getBoundingClientRect();
                    if (!hits(box)) continue;
                    ctx.fillText(upper ? word.toUpperCase() : word, box.left, box.bottom - descent);
                }
            }
        }
        ctx.restore();
        this.texture.needsUpdate = true;
        const width = this.canvas.width / scale;
        const height = this.canvas.height / scale;
        this.cropUV.value.set(crop.left / width, crop.top / height, crop.right / width, crop.bottom / height);
    }

    dispose() {
        this.observer.disconnect();
        this.texture.dispose();
        this.target.dispose();
    }
}
