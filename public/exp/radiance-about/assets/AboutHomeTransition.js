const origin = location.origin;
const home = new URL("../home.html", import.meta.url);

export function isTransitionKey(event) {
    return event.code === "KeyT" && !event.defaultPrevented && !event.repeat && !event.isComposing
        && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey
        && !event.target.closest?.("input, select, textarea, [contenteditable]");
}

function createLayer(mode) {
    const layer = document.createElement("iframe");
    layer.className = "about-home-transition";
    layer.src = new URL(`../transition.html?mode=${mode}`, import.meta.url).href;
    layer.title = "About to Home transition";
    layer.setAttribute("aria-hidden", "true");
    layer.tabIndex = -1;
    document.body.append(layer);
    return layer;
}

export function setupAboutHomeTransition() {
    const root = document.documentElement;
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
    let layer;
    let ready = false;
    let unavailable = false;
    let requested = false;
    let playing = false;
    let timeout;

    function goHome() {
        clearTimeout(timeout);
        location.assign(home);
    }

    function play() {
        if (playing) return;
        playing = true;
        clearTimeout(timeout);
        root.setAttribute("data-about-leaving", "");
        layer.classList.add("about-home-transition--visible");
        layer.contentWindow.postMessage({ type: "radiance:transition-play" }, origin);
        timeout = setTimeout(goHome, 6000);
    }

    function prepare() {
        if (!layer && !reducedMotion.matches) layer = createLayer("about");
    }

    addEventListener("message", event => {
        if (!layer || event.source !== layer.contentWindow || event.origin !== origin) return;
        if (event.data?.type === "radiance:transition-ready") {
            ready = true;
            if (requested) play();
        }
        if (event.data?.type === "radiance:transition-unavailable") {
            unavailable = true;
            if (requested) goHome();
        }
        if (event.data?.type === "radiance:transition-done" && playing) goHome();
    });

    function startTransition() {
        if (requested) return;
        requested = true;
        if (reducedMotion.matches || unavailable) {
            goHome();
            return;
        }
        prepare();
        if (ready) play();
        else timeout = setTimeout(goHome, 2400);
    }

    document.addEventListener("keydown", event => {
        if (!isTransitionKey(event) || document.querySelector(".about-player:not([hidden])")) return;
        event.preventDefault();
        startTransition();
    });

    document.querySelector("[data-about-home-link]")?.addEventListener("click", event => {
        if (event.defaultPrevented || event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        event.preventDefault();
        startTransition();
    });

    // A cross-document navigation may keep About in the back-forward cache.
    addEventListener("pageshow", ({ persisted }) => {
        if (!persisted) return;
        clearTimeout(timeout);
        root.removeAttribute("data-about-leaving");
        layer?.remove();
        layer = undefined;
        ready = unavailable = requested = playing = false;
        prepare();
    });

    if (document.readyState === "complete") prepare();
    else addEventListener("load", prepare, { once: true });
}
