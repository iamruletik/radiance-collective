const storageKey = "radiance-menu-hover";
const defaults = { distance: 4, duration: 180, easing: [.22, 1, .36, 1] };

function readMenuHover() {
    try {
        const saved = JSON.parse(localStorage.getItem(storageKey));
        if (saved && Number.isFinite(saved.distance) && saved.distance >= 0
            && Number.isFinite(saved.duration) && saved.duration >= 0
            && Array.isArray(saved.easing) && saved.easing.length === 4
            && saved.easing.every(Number.isFinite)
            && [saved.easing[0], saved.easing[2]].every(x => x >= 0 && x <= 1)) {
            return { distance: saved.distance, duration: saved.duration, easing: saved.easing };
        }
    } catch {}
    return { ...defaults, easing: [...defaults.easing] };
}

export const menuHover = readMenuHover();

function applyMenuHover() {
    const style = document.documentElement.style;
    style.setProperty("--menu-hover-offset", `${-menuHover.distance}px`);
    style.setProperty("--menu-hover-duration", `${menuHover.duration}ms`);
    style.setProperty("--menu-hover-easing", `cubic-bezier(${menuHover.easing.join(", ")})`);
}

export function saveMenuHover() {
    applyMenuHover();
    try { localStorage.setItem(storageKey, JSON.stringify(menuHover)); } catch {}
}

export function setupMenuHover() {
    applyMenuHover();
    function sync() {
        Object.assign(menuHover, readMenuHover());
        applyMenuHover();
        document.dispatchEvent(new Event("menu-hover-settings-sync"));
    }

    addEventListener("storage", ({ key }) => {
        if (key === storageKey || key === null) sync();
    });
    addEventListener("pageshow", ({ persisted }) => {
        if (persisted) sync();
    });
}
