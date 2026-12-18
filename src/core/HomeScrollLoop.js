import { normaliseSettings, sampleTrack, timeForValue } from "./FooterFlipCurves.js";
import FooterFlipMask from "./FooterFlipMask.js";
import animationSettings from "./footer-flip.json";

const MASK_STEPS = 240;
const lerp = (a, b, t) => a + (b - a) * t;
const clampTime = t => Math.max(0, Math.min(1, t));
const scrollKeys = new Set(["ArrowDown", "PageDown", "End", " ", "Spacebar"]);

export default class HomeScrollLoop {
    constructor(lenis, timeline, settings) {
        this.lenis = lenis
        this.timeline = timeline
        this.settings = normaliseSettings(animationSettings)
        this.geometry = { ...settings.halo, angle: settings.haloTimeline.poses.rest.rotationX, focalLength: settings.stage.lens }
        this.reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
    }

    setup(content, intro) {
        this.intro = intro
        this.heroFrame = content.querySelector('.hero')
        this.footer = content.querySelector('.footer')
        this.lastWheel = -Infinity
        this.lastDelta = 0
        this.events = new AbortController()
        this.mask = new FooterFlipMask({
            footerParts: [this.footer, document.querySelector('.header'), document.querySelector('.header__tagline')],
            heroFrame: this.heroFrame
        })
        let options = { capture: true, passive: false, signal: this.events.signal }
        addEventListener('wheel', this.onWheel, options)
        addEventListener('touchstart', this.onTouchStart, { ...options, passive: true })
        addEventListener('touchmove', this.onTouchMove, options)
        addEventListener('keydown', this.onKey, options)
        addEventListener('resize', () => this.resize(), options)
    }

    atFooter() {
        return !this.active && !this.lenis.isStopped && this.lenis.limit - scrollY < 4
    }

    block(event) {
        if (event.cancelable) event.preventDefault()
        event.stopImmediatePropagation()
    }

    onWheel = (event) => {
        if (event.ctrlKey || event.target.closest?.(".header, dialog, .site-menu")) return;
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
        this.touchY = event.target.closest?.(".header, dialog, .site-menu") ? null : event.touches[0]?.clientY;
        this.finishedTouch = false;
    };

    onTouchMove = (event) => {
        if (event.target.closest?.(".header, dialog, .site-menu")) return;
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
        if (!scrollKeys.has(event.key) || event.target.closest?.(".header, input, textarea, select, button, dialog, [contenteditable]")) return;
        if (this.active || (this.finishedKey && event.repeat)) return this.block(event);
        this.finishedKey = false;
        if (this.atFooter()) {
            this.block(event);
            this.finishedKey = true;
            this.start();
        }
    };

    poses() {
        const { angle, focalLength } = this.geometry;
        const tan = 12 / focalLength;
        let depth = name => this.timeline.stage.camera.position.y - this.timeline.anchored[name].positionY
        return { footer: { rotationX: angle, depth: depth('awards') }, rest: { rotationX: angle, depth: depth('rest') }, tan }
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
        this.lenis.stop()
        this.replayed = false
        this.heroFrame.classList.add("is-flip-target");
        this.resize();
        this.advance(0, this.poseAt(0))
        this.startedAt = performance.now();
        this.frame = requestAnimationFrame(this.update)
    }

    resize() {
        if (!this.active) return;
        this.heroFrame.style.transform = 'translateY(' + scrollY + 'px)'
        this.from = this.poses();
        this.edge = Math.PI;
        this.openAngle = this.edge + 1.36;
        this.invalidate();
    }

    invalidate() {
        if (!this.active) return;
        this.edgeAt = this.timeAtAngle(this.edge);
        this.openAt = this.timeAtAngle(this.openAngle);
        this.mask.reset(this.heroFrame.clientWidth, innerHeight);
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
        const aspect = this.heroFrame.clientWidth / innerHeight;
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

    update = now => {
        if (!this.active) return
        this.time = clampTime((now - this.startedAt) / (this.settings.duration * 1000))
        let pose = this.poseAt(this.time)
        this.timeline.flipPose = { ...pose, blend: sampleTrack(this.settings.tracks.blend, this.time) }
        this.advance(this.time, pose)
        if (!this.replayed && this.time >= this.edgeAt) {
            this.replayed = true
            this.intro.replay()
        }
        if (this.time < 1) this.frame = requestAnimationFrame(this.update)
        else this.finish()
    }

    finish() {
        this.lenis.scrollTo(0, { immediate: true, force: true })
        this.timeline.pose = null
        this.finishedGesture = true
        this.clear()
        this.lenis.start()
    }

    clear() {
        cancelAnimationFrame(this.frame)
        this.timeline.flipPose = null
        this.mask.clear()
        this.heroFrame.style.removeProperty('transform')
        this.heroFrame.classList.remove('is-flip-target')
        document.documentElement.removeAttribute('data-footer-flip')
        this.active = false
    }

    destroy() {
        this.events?.abort()
        if (this.active) this.clear()
        this.events = null
        this.mask = null
        this.heroFrame = null
        this.footer = null
        this.intro = null
    }
}
