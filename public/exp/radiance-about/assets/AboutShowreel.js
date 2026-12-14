import { cubicBezier } from "./AboutEasing.js";
import { motion } from "./AboutMotion.js";

// Scroll stretches the oval in the page. The same visible ellipse is the start of the player morph.
const DESIGN_WIDTH = 1440;
const DESIGN_HEIGHT = 800;
const MOBILE_WIDTH = 402;
const MOBILE_HEIGHT = 692;
const MOBILE_UNIT_MAX = 1.35;
const VIDEO_RATIO = 16 / 9;
const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const mix = (from, to, progress) => from + (to - from) * progress;
const time = seconds => {
    const whole = Math.floor(seconds || 0);
    return `${String(Math.floor(whole / 60)).padStart(2, "0")}:${String(whole % 60).padStart(2, "0")}`;
};

export function setupShowreel({ root, player, cursor, reducedMotion, mobile }) {
    const oval = root.querySelector(".about-reel__oval");
    const video = root.querySelector(".about-reel__video");
    const stage = player.querySelector(".about-player__stage");
    const progressBar = player.querySelector(".about-player__progress");
    const timeLabel = player.querySelector(".about-player__time");
    const closeButton = player.querySelector(".about-player__close");
    let state = "closed";
    let morph;
    let frame = 0;
    let from;
    let layout;
    let ovalHeight = 0;
    let inView = false;
    let hovering = false;
    let returnFocus;

    // The video covers the largest box it has to fill, so growing the oval only reveals more of it.
    const cover = (width, height) => {
        const videoWidth = Math.max(width, height * VIDEO_RATIO);
        return [videoWidth, videoWidth / VIDEO_RATIO];
    };

    function placeVideo(centerX, centerY, width, height) {
        video.style.width = `${width}px`;
        video.style.height = `${height}px`;
        video.style.transform = `translate(${centerX - width / 2}px, ${centerY - height / 2}px)`;
    }

    function drawOval(position = window.scrollY) {
        const { width, top, base, full, ease } = layout;
        // The last frame coincides with the lower tip of the grown oval leaving the viewport.
        const progress = clamp(position / (top + full));
        ovalHeight = mix(base, full, clamp(cubicBezier(ease, progress)));
        oval.style.clipPath = `inset(0 0 ${full - ovalHeight}px 0 round ${width / 2}px / ${ovalHeight / 2}px)`;
        if (video.parentElement === oval) placeVideo(width / 2, ovalHeight / 2, ...cover(width, full));
    }

    // progress 0 = the oval on the page, 1 = the full viewport.
    function drawPlayer(progress) {
        const width = player.clientWidth;
        const height = player.clientHeight;
        const x = mix(from.x, 0, progress);
        const y = mix(from.y, 0, progress);
        const boxWidth = mix(from.width, width, progress);
        const boxHeight = mix(from.height, height, progress);
        const radiusX = mix(from.width / 2, 0, progress);
        const radiusY = mix(from.height / 2, 0, progress);
        stage.style.clipPath = `inset(${y}px ${width - x - boxWidth}px ${height - y - boxHeight}px ${x}px round ${radiusX}px / ${radiusY}px)`;
        const [startWidth, startHeight] = cover(from.width, from.max);
        const [endWidth, endHeight] = cover(width, height);
        placeVideo(
            mix(from.x + from.width / 2, width / 2, progress),
            mix(from.y + from.height / 2, height / 2, progress),
            mix(startWidth, endWidth, progress),
            mix(startHeight, endHeight, progress),
        );
    }

    function measureOval() {
        const rect = oval.getBoundingClientRect();
        return { x: rect.left, y: rect.top, width: rect.width, height: ovalHeight, max: layout.full };
    }

    function tick(now) {
        frame = 0;
        if (morph) {
            const { start, duration, ease, to } = morph;
            const linear = duration ? clamp((now - start) / duration) : 1;
            const eased = cubicBezier(ease, linear);
            drawPlayer(to ? eased : 1 - eased);
            if (linear >= 1) {
                const done = morph.done;
                morph = undefined;
                done();
            } else frame = requestAnimationFrame(tick);
        }
    }

    function runMorph(to, duration, ease, done) {
        morph = { start: performance.now(), duration: reducedMotion.matches ? 0 : duration, ease, to, done };
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(tick);
    }

    function setCursor(kind) {
        if (kind) cursor.dataset.cursor = kind;
        else delete cursor.dataset.cursor;
    }

    function updateCursor() {
        if (state !== "closed") setCursor("close");
        else setCursor(hovering ? "play" : null);
    }

    function updatePreview() {
        if (state !== "closed") return;
        if (inView && !reducedMotion.matches) video.play().catch(() => {});
        else video.pause();
    }

    function updateTime() {
        const { currentTime, duration } = video;
        progressBar.style.width = `${duration ? currentTime / duration * 100 : 0}%`;
        timeLabel.textContent = time(currentTime);
    }

    function open() {
        if (state !== "closed") return;
        drawOval();
        from = measureOval();
        state = "opening";
        returnFocus = document.activeElement;
        player.hidden = false;
        stage.append(video);
        drawPlayer(0);
        video.currentTime = 0;
        video.muted = false;
        video.play().catch(() => {
            video.muted = true;
            video.play().catch(() => {});
        });
        updateTime();
        updateCursor();
        closeButton.focus({ preventScroll: true });
        runMorph(true, motion.showreel.openDuration, motion.showreel.openEase, () => {
            state = "open";
            player.toggleAttribute("data-open", true);
        });
    }

    function close() {
        if (state !== "open" && state !== "opening") return;
        state = "closing";
        player.toggleAttribute("data-open", false);
        drawOval();
        from = measureOval();
        runMorph(false, motion.showreel.closeDuration, motion.showreel.closeEase, () => {
            state = "closed";
            video.muted = true;
            oval.prepend(video);
            player.hidden = true;
            stage.style.clipPath = "";
            drawOval();
            updatePreview();
            hovering = oval.matches(":hover");
            updateCursor();
            if (returnFocus === oval) oval.focus({ preventScroll: true });
        });
    }

    // If closing starts mid-opening, the close runs from where the opening had got to.
    function closeFromCurrent() {
        if (state === "opening" && morph) {
            const elapsed = clamp((performance.now() - morph.start) / Math.max(1, morph.duration));
            state = "open";
            const progress = cubicBezier(morph.ease, elapsed);
            close();
            const duration = motion.showreel.closeDuration;
            const ease = motion.showreel.closeEase;
            // Find the close time whose position matches the current one, so nothing jumps.
            let low = 0;
            let high = 1;
            for (let step = 0; step < 24; step++) {
                const middle = (low + high) / 2;
                if (1 - cubicBezier(ease, middle) > progress) low = middle;
                else high = middle;
            }
            morph.start = performance.now() - low * duration;
            return;
        }
        close();
    }

    oval.addEventListener("click", open);
    oval.addEventListener("pointerenter", event => {
        hovering = event.pointerType === "mouse";
        updateCursor();
    });
    oval.addEventListener("pointerleave", () => {
        hovering = false;
        updateCursor();
    });
    window.addEventListener("pointermove", event => {
        if (event.pointerType !== "mouse") return;
        cursor.style.transform = `translate(${event.clientX}px, ${event.clientY}px)`;
    }, { passive: true });
    document.documentElement.addEventListener("pointerleave", () => setCursor(null));
    document.documentElement.addEventListener("pointerenter", updateCursor);

    player.addEventListener("click", closeFromCurrent);
    // The page stays where it is while the showreel is open.
    for (const type of ["wheel", "touchmove"]) {
        player.addEventListener(type, event => event.preventDefault(), { passive: false });
    }
    window.addEventListener("keydown", event => {
        if (state === "closed") return;
        if (event.key === "Escape") {
            event.preventDefault();
            closeFromCurrent();
        } else if ([" ", "ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", "Tab"].includes(event.key)) {
            if (event.target !== closeButton || event.key === "Tab") event.preventDefault();
        }
    });

    video.addEventListener("timeupdate", updateTime);
    new IntersectionObserver(entries => {
        inView = entries.some(entry => entry.isIntersecting);
        updatePreview();
    }).observe(root);
    reducedMotion.addEventListener("change", updatePreview);

    function resize() {
        const { width, top } = root.getBoundingClientRect();
        const viewport = window.innerHeight;
        const documentTop = top + window.scrollY;
        const base = Math.max(1, viewport - documentTop);
        const { growth, mobileGrowth, growEase, mobileGrowEase } = motion.showreel;
        const unit = mobile.matches
            ? Math.min(width / MOBILE_WIDTH, viewport / MOBILE_HEIGHT, MOBILE_UNIT_MAX)
            : Math.min(width / DESIGN_WIDTH, viewport / DESIGN_HEIGHT);
        const more = (mobile.matches ? mobileGrowth : growth) * unit;
        const full = base + (reducedMotion.matches ? 0 : more);
        layout = { width, top: documentTop, base, full, ease: mobile.matches ? mobileGrowEase : growEase };
        root.style.height = `${full}px`;
        drawOval();
        if (state === "open") drawPlayer(1);
    }

    mobile.addEventListener("change", resize);
    resize();

    return {
        update: drawOval,
        resize,
        updateSettings: resize,
        open() {
            if (state === "closed") {
                root.scrollIntoView({ block: "center", behavior: "instant" });
                drawOval();
            }
            open();
        },
    };
}
