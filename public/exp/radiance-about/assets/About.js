import { cubicBezier } from "./AboutEasing.js";
import { motion } from "./AboutMotion.js";
import { setupMotionPanel } from "./AboutMotionPanel.js";
import { setupShowreel } from "./AboutShowreel.js";
import { setupAboutHomeTransition } from "./AboutHomeTransition.js";

setupAboutHomeTransition();

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const mobileLayout = matchMedia("(max-width: 760px)");
const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const mix = (from, to, progress) => from + (to - from) * progress;
const cssEase = ease => `cubic-bezier(${ease.join(",")})`;
const phase = (time, start, duration) => clamp((time - start) / Math.max(1, duration));

function wrapWords(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const node of nodes) {
        const fragment = document.createDocumentFragment();
        for (const part of node.textContent.split(/(\s+)/)) {
            if (!part) continue;
            if (/^\s+$/.test(part)) {
                fragment.append(part);
                continue;
            }
            const mask = document.createElement("span");
            const inner = document.createElement("span");
            mask.className = "about-reveal";
            inner.className = "about-reveal__inner";
            inner.textContent = part;
            mask.append(inner);
            fragment.append(mask);
        }
        node.replaceWith(fragment);
    }
    return Array.from(root.querySelectorAll(".about-reveal"));
}

function setupReveal(section) {
    const heading = section.querySelector("h2");
    const headingMasks = wrapWords(heading);
    const copyMasks = wrapWords(section.querySelector(".about-ideas__copy"));
    let revealed = false;

    function setRevealed(value) {
        revealed = value;
        section.toggleAttribute("data-revealed", value);
    }

    // Heading words get their own delay; paragraph words share a delay per rendered line.
    function layout() {
        const { headingDuration, headingStagger, headingEase, copyDelay, copyDuration, copyStagger, copyEase } = motion.ideasReveal;
        section.style.setProperty("--reveal-heading-duration", `${headingDuration}ms`);
        section.style.setProperty("--reveal-heading-ease", cssEase(headingEase));
        section.style.setProperty("--reveal-copy-duration", `${copyDuration}ms`);
        section.style.setProperty("--reveal-copy-ease", cssEase(copyEase));
        headingMasks.forEach((mask, index) => mask.style.setProperty("--reveal-delay", `${index * headingStagger}ms`));
        let line = -1;
        let lineTop;
        for (const mask of copyMasks) {
            const top = mask.getBoundingClientRect().top;
            if (lineTop === undefined || Math.abs(top - lineTop) > 4) {
                line += 1;
                lineTop = top;
            }
            mask.style.setProperty("--reveal-delay", `${copyDelay + line * copyStagger}ms`);
        }
    }

    function update() {
        if (reducedMotion.matches) {
            if (!revealed) setRevealed(true);
            return;
        }
        const viewportHeight = document.documentElement.clientHeight;
        const top = heading.getBoundingClientRect().top;
        if (!revealed && top < viewportHeight * motion.ideasReveal.trigger / 100) setRevealed(true);
        else if (revealed && top > viewportHeight) setRevealed(false);
    }

    function replay() {
        setRevealed(false);
        void section.offsetWidth;
        setRevealed(true);
    }

    return { layout, update, replay };
}

function setupIdeas(onLayoutChange) {
    const section = document.querySelector(".about-ideas");
    const stage = section.querySelector(".about-ideas__stage");
    const flight = section.querySelector(".about-ideas__flight");
    const graph = section.querySelector(".about-graph");
    const words = Array.from(section.querySelectorAll(".about-ideas__word"), source => {
        const name = source.dataset.label;
        const overlay = document.createElement("span");
        overlay.textContent = source.textContent;
        flight.append(overlay);
        const target = graph.querySelector(`.${name}-label .line > span`);
        const fallbackTarget = graph.querySelector(`.about-graph__mask--${name}`);
        return { source, overlay, target, fallbackTarget };
    });
    const copy = section.querySelector(".about-ideas__copy");
    const reveal = setupReveal(section);
    let torus;
    let sectionTop = 0;
    let scrollStart = 0;
    let scrollDistance = 1;
    let lastTime;

    const preload = new IntersectionObserver(entries => {
        if (!entries.some(entry => entry.isIntersecting)) return;
        preload.disconnect();
        import("./AboutTorus.js").then(({ createTorusScene }) => {
            torus = createTorusScene(graph, {
                scrollDriven: true,
                scaleForWidth: width => width <= 760 ? 1.67 * Math.min(1, (402 * 1.35) / width) : .73,
                minLabelPixels: 10,
                labelInsetForWidth: width => width <= 760 ? 16 : 0,
            });
            invalidate();
        }).catch(() => {
            graph.dataset.torusReady = "false";
            invalidate();
        });
    }, { rootMargin: "900px 0px" });
    preload.observe(graph);

    const timelineDuration = () => {
        const { approach, fade, flight } = motion.ideas;
        return approach + fade + flight;
    };

    function invalidate() {
        lastTime = undefined;
        onLayoutChange();
    }

    function resize() {
        section.toggleAttribute("data-word-motion", !reducedMotion.matches);
        section.style.setProperty("--ideas-gap", `${motion.ideas.gap}px`);
        reveal.layout();
        const position = window.scrollY;
        const viewportHeight = document.documentElement.clientHeight;
        const lastScroll = document.scrollingElement.scrollHeight - viewportHeight;
        const bounds = copy.getBoundingClientRect();
        const copyCenter = position + bounds.top + bounds.height / 2;
        sectionTop = section.getBoundingClientRect().top + position;
        scrollStart = clamp(copyCenter - viewportHeight * .79, 0, Math.max(0, lastScroll - 1));
        const requestedDistance = timelineDuration() * .30 * viewportHeight / 800 / motion.ideas.speed;
        scrollDistance = Math.max(1, Math.min(requestedDistance, lastScroll - scrollStart));
        invalidate();
    }

    function flyWords(progress) {
        const bounds = stage.getBoundingClientRect();
        const live = graph.dataset.torusReady === "true";
        const positions = words.map(({ source, target, fallbackTarget, overlay }) => ({
            start: source.getBoundingClientRect(),
            end: (live ? target : fallbackTarget).getBoundingClientRect(),
            overlay,
        }));
        for (const { start, end, overlay } of positions) {
            const targetX = end.left + end.width / 2;
            const targetY = end.top + end.height / 2;
            const targetSize = end.height / (live ? 1.2 : 1.65);
            const sourceSize = start.height / (mobileLayout.matches ? 1.4 : 1.3);
            const translateX = mix(start.left + start.width / 2, targetX, progress) - bounds.left;
            const translateY = mix(start.top + start.height / 2, targetY, progress) - bounds.top;
            const scale = mix(1, targetSize / sourceSize, progress);
            overlay.style.transform = `translate(${translateX}px, ${translateY}px) translate(-50%, -50%) scale(${scale})`;
        }
    }

    function updateScroll(position) {
        document.body.toggleAttribute("data-about-ideas", sectionTop - position <= 48);
        reveal.update();
        if (reducedMotion.matches) {
            stage.removeAttribute("data-flight");
            stage.removeAttribute("style");
            flight.hidden = true;
            graph.setAttribute("data-settled", "");
            torus?.setPlayback({ settled: true, orbit: 0, dashes: 0 });
            return;
        }

        const { approach, fade, flight: flightDuration, rotationSpeed, dashSpeed, flightEase } = motion.ideas;
        const fadeEnd = approach + fade;
        const end = fadeEnd + flightDuration;
        const time = clamp((position - scrollStart) / scrollDistance) * end;
        if (time === lastTime) return;
        lastTime = time;

        const fading = phase(time, approach, fade);
        const airborne = time > fadeEnd && time < end;
        const settled = time >= end;
        stage.style.setProperty("--copy-opacity", 1 - cubicBezier([.27, .49, .5, 1], fading));
        stage.toggleAttribute("data-flight", airborne || settled);
        graph.toggleAttribute("data-settled", settled);
        flight.hidden = !airborne;

        if (airborne) flyWords(cubicBezier(flightEase, phase(time, fadeEnd, flightDuration)));
        torus?.setPlayback({ settled, orbit: rotationSpeed, dashes: dashSpeed });
    }

    function preview() {
        const destination = reducedMotion.matches ? sectionTop : scrollStart;
        window.scrollTo({ top: destination, behavior: "instant" });
    }

    function previewReveal() {
        if (!reducedMotion.matches) window.scrollTo({ top: Math.max(0, scrollStart - 1), behavior: "instant" });
        reveal.replay();
    }

    return { resize, updateScroll, preview, previewReveal, updateReveal: reveal.layout };
}

const showreel = setupShowreel({
    root: document.querySelector(".about-reel"),
    player: document.querySelector(".about-player"),
    cursor: document.querySelector(".about-cursor"),
    reducedMotion,
    mobile: mobileLayout,
});
const ideas = setupIdeas(scheduleScroll);
let frame = 0;

function updateScroll(position) {
    showreel.update(position);
    ideas.updateScroll(position);
}

function scheduleScroll() {
    if (frame) return;
    frame = requestAnimationFrame(() => {
        frame = 0;
        updateScroll(window.scrollY);
    });
}

function resize() {
    showreel.resize();
    ideas.resize();
}

window.addEventListener("scroll", scheduleScroll, { passive: true });
window.addEventListener("resize", resize);
new ResizeObserver(resize).observe(document.querySelector(".about-intro"));
reducedMotion.addEventListener("change", resize);
document.fonts.ready.then(resize);
resize();

if (new URLSearchParams(location.search).has("motion")) setupMotionPanel({
    onChange(section) {
        if (section === "showreel") showreel.updateSettings();
        if (section === "ideas") ideas.resize();
        if (section === "ideasReveal") {
            ideas.updateReveal();
            scheduleScroll();
        }
    },
    previewReveal: ideas.previewReveal,
    previewIdeas: ideas.preview,
    openShowreel: showreel.open,
    mobile: mobileLayout,
});
