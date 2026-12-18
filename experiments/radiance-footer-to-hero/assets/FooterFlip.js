import { flipDefaults, normaliseSettings, sampleTrack, timeForValue } from "./FooterFlipCurves.js";
import FooterFlipMask from "./FooterFlipMask.js";
import HeroIntro from "./HeroIntro.js";

const MASK_STEPS = 240;
const lerp = (a, b, t) => a + (b - a) * t;
const clampTime = t => Math.max(0, Math.min(1, t));
const scrollKeys = new Set(["ArrowDown", "PageDown", "End", " ", "Spacebar"]);

export async function loadFlipSettings() {
    try {
        const response = await fetch(new URL("./footer-flip.json", import.meta.url));
        if (response.ok) return normaliseSettings(await response.json());
    } catch {}
    return normaliseSettings(flipDefaults);
}

export default class FooterFlip {
    constructor({ hero, footer, settings, geometry, introContext }) {
        Object.assign(this, { hero, footer, settings, geometry, introContext });
        this.reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
        this.header = document.querySelector(".header");
        this.active = false;
        this.lastWheel = -Infinity;
        this.lastDelta = 0;
    }

    setup() {
        // The live hero keeps its layout and interaction. Its inert copy matches the resting
        // frame while the scroll is still at the footer.
        const copy = this.hero.cloneNode(true);
        copy.removeAttribute("id");
        copy.removeAttribute("data-component");
        copy.querySelector("[data-mask-anchor]").remove();
        this.maskedIntro = new HeroIntro(copy, this.introContext);
        this.heroFrame = document.createElement("div");
        this.heroFrame.className = "return-hero__frame";
        this.heroFrame.append(copy);
        document.querySelector(".return-hero").append(this.heroFrame);
        this.mask = new FooterFlipMask({
            footerParts: [...document.querySelectorAll(
                ".closing__title > *, .closing__stage > :not(.closing__title, [data-mask-anchor]), .header__logo")],
            heroFrame: this.heroFrame,
        });

        const options = { capture: true, passive: false };
        addEventListener("wheel", this.onWheel, options);
        addEventListener("touchstart", this.onTouchStart, { capture: true, passive: true });
        addEventListener("touchmove", this.onTouchMove, options);
        addEventListener("keydown", this.onKey, { capture: true });
        addEventListener("resize", () => this.resize());
        addEventListener("scroll", () => {
            if (!this.active) this.header.toggleAttribute("data-logo-docked", scrollY > this.footer.offsetTop * 0.3);
        }, { passive: true });
    }

    get footerTarget() {
        return this.footer.getBoundingClientRect().top + scrollY;
    }

    atFooter() {
        return !this.active && Math.abs(scrollY - this.footerTarget) < 4;
    }

    block(event) {
        if (event.cancelable) event.preventDefault();
        event.stopImmediatePropagation();
    }

    onWheel = (event) => {
        if (event.ctrlKey || event.target.closest?.(".flip-panel, dialog, .site-menu")) return;
        const now = performance.now();
        const delta = event.deltaY;
        const growing = Math.abs(delta) > 12 && Math.abs(delta) > Math.abs(this.lastDelta) * 1.8;
        const newGesture = now - this.lastWheel > this.settings.gestureGap * 1000 || growing;
        this.lastWheel = now;
        this.lastDelta = delta;
        if (this.active) return this.block(event);
        if (this.finishedGesture && delta > 0 && !newGesture) return this.block(event);
        this.finishedGesture = false;
        if (!this.atFooter() || delta <= 0) return;
        this.block(event);
        if (newGesture) this.start();
    };

    onTouchStart = (event) => {
        this.touchY = event.target.closest?.(".flip-panel, dialog, .site-menu") ? null : event.touches[0]?.clientY;
        this.finishedTouch = false;
    };

    onTouchMove = (event) => {
        if (event.target.closest?.(".flip-panel, dialog, .site-menu")) return;
        if (this.active || this.finishedTouch) return this.block(event);
        if (this.touchY == null || !this.atFooter()) return;
        if (this.touchY - (event.touches[0]?.clientY ?? this.touchY) > 6) {
            this.block(event);
            this.touchY = null;
            this.finishedTouch = true;
            this.start();
        }
    };

    onKey = (event) => {
        if (!scrollKeys.has(event.key) || event.target.closest?.(".flip-panel, input, textarea, select, button, dialog, [contenteditable]")) return;
        if (this.active || (this.finishedKey && event.repeat)) return this.block(event);
        this.finishedKey = false;
        if (this.atFooter()) {
            this.block(event);
            this.finishedKey = true;
            this.start();
        }
    };

    poses() {
        const { angle, focalLength, radius, tube } = this.geometry;
        const tan = 12 / focalLength;
        const diameter = 2 * (radius + tube);
        const faceHeight = Math.max(diameter * Math.abs(Math.sin(angle)), 2 * tube);
        const read = name => {
            const anchor = document.querySelector(`[data-mask-anchor="${name}"]`).getBoundingClientRect();
            const depth = Math.max(diameter / anchor.width, faceHeight / anchor.height) * this.heroFrame.clientHeight / (2 * tan);
            return { rotationX: angle, depth };
        };
        return { footer: read("footer"), rest: read("hero"), tan };
    }

    get turn() {
        const { footer, rest } = this.from;
        return Math.PI * 2 + rest.rotationX - footer.rotationX;
    }

    timeAtAngle(angle, { footer, rest } = this.from) {
        const turn = Math.PI * 2 + rest.rotationX - footer.rotationX;
        return timeForValue(this.settings.tracks.rotation, (angle - footer.rotationX) / turn);
    }

    start() {
        if (this.active) return;
        if (this.reducedMotion.matches) {
            this.finish();
            return;
        }
        this.active = true;
        this.time = 0;
        document.documentElement.toggleAttribute("data-footer-flip", true);
        this.maskedIntro.seek(0);
        this.heroFrame.classList.add("is-flip-target");
        this.resize();
        this.header.setAttribute("data-logo-docked", "");
        this.startedAt = performance.now();
        requestAnimationFrame(this.update);
    }

    resize() {
        if (!this.active) return;
        scrollTo({ top: this.footerTarget, behavior: "instant" });
        this.from = this.poses();
        this.edge = Math.PI;
        this.openAngle = this.edge + 1.36;
        this.invalidate();
    }

    invalidate() {
        if (!this.active) return;
        this.edgeAt = this.timeAtAngle(this.edge);
        this.openAt = this.timeAtAngle(this.openAngle);
        this.mask.reset(this.heroFrame.clientWidth, this.heroFrame.clientHeight);
        // Start the mask at the widest opening before the edge, so the outward
        // pass of the growing ring does not erase the footer.
        const faceAt = this.timeAtAngle(Math.PI / 2);
        let widest = -Infinity;
        for (let step = 0; step < 64; step++) {
            const t = lerp(faceAt, this.edgeAt, step / 64);
            const height = this.mask.openingHeight(this.mask.innerRim(this.poseAt(t)));
            if (height > widest) {
                widest = height;
                this.closingAt = t;
            }
        }
        this.mask.setSweep(this.poseAt(this.closingAt), this.poseAt(this.openAt, this.openAngle));
        this.sampled = -1;
        this.maskTime = -1;
    }

    poseAt(t, exactAngle) {
        const { settings, from } = this;
        const { tracks } = settings;
        const { footer, rest, tan } = from;
        const { radius, tube } = this.geometry;
        const blend = sampleTrack(tracks.blend, t);
        const outer = radius + tube;
        const baseDepth = lerp(Math.log(footer.depth), Math.log(rest.depth), blend);
        const aspect = this.heroFrame.clientWidth / this.heroFrame.clientHeight;
        const peakDepth = Math.max(outer * 1.25, outer / (settings.peakWidth * tan * aspect));
        const depth = Math.exp(lerp(baseDepth, Math.log(peakDepth), sampleTrack(tracks.size, t)));
        const rotationX = exactAngle ?? footer.rotationX + this.turn * sampleTrack(tracks.rotation, t);
        return { rotationX, depth, tan, radius, tube };
    }

    advance(t, pose) {
        if (t === this.maskTime) return;
        if (t < this.maskTime) this.invalidate();
        if (this.maskTime >= this.openAt) return;
        const target = Math.floor(Math.min(t, this.openAt) * MASK_STEPS);
        for (let step = this.sampled + 1; step <= target; step++) {
            const at = step / MASK_STEPS;
            if (at >= this.edgeAt) this.mask.sampleOpening(this.poseAt(at));
            else if (at >= this.closingAt) this.mask.sampleClosing(this.poseAt(at));
        }
        this.sampled = target;
        const pastEdge = t >= this.edgeAt;
        const closing = t > this.closingAt && !pastEdge;
        const fullyOpen = t >= this.openAt;
        this.mask.draw({
            closingPose: closing ? pose : null,
            openingPose: pastEdge && !fullyOpen ? pose : null,
            pastEdge,
        });
        this.maskTime = t;
    }

    get introElapsed() {
        return Math.max(0, this.time - this.edgeAt) * this.settings.duration * 1000;
    }

    update = now => {
        this.time = clampTime((now - this.startedAt) / (this.settings.duration * 1000));
        this.advance(this.time, this.poseAt(this.time));
        this.maskedIntro.seek(this.introElapsed);
        if (this.time < 1) requestAnimationFrame(this.update);
        else this.finish();
    };

    finish() {
        scrollTo({ top: 0, behavior: "instant" });
        this.header.removeAttribute("data-logo-docked");
        if (!this.reducedMotion.matches) this.liveIntro.playFrom(this.introElapsed);
        this.finishedGesture = true;
        this.mask.clear();
        this.heroFrame.classList.remove("is-flip-target");
        document.documentElement.removeAttribute("data-footer-flip");
        this.active = false;
    }
}
