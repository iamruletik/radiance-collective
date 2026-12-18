export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
export const linearEase = [1 / 3, 1 / 3, 2 / 3, 2 / 3];
export const keySpacing = 0.005;
export const fields = {
    duration: { min: 0.2, max: 8, step: 0.05 },
    peakWidth: { min: 0.2, max: 4, step: 0.01 },
    gestureGap: { min: 0, max: 1, step: 0.01 },
};

// Keep the fallback and editor reset in sync with footer-flip.json.
export const flipDefaults = {
    duration: 3,
    peakWidth: 1.05,
    gestureGap: 0.18,
    tracks: {
        rotation: [
            { t: 0, v: 0 },
            { t: 1, v: 1, ease: [0.185, 0, 0.1658990293560606, 1] },
        ],
        size: [
            { t: 0, v: 0 },
            { t: 0.25, v: 1, ease: [0.45176609848484856, 0, 0.2672727272727273, 1] },
            { t: 1, v: 0, ease: [0.2966306818181817, 0, 0.35450284090909073, 0.9832157258064516] },
        ],
        // Retained in saved presets for compatibility with the flip save endpoint.
        offset: [
            { t: 0, v: 1 },
            { t: 0.19, v: 0, ease: [0.45, 0, 0.6, 1] },
            { t: 0.38, v: 0, ease: [...linearEase] },
            { t: 0.62, v: 1, ease: [0.2, 0.6, 0.4, 1] },
            { t: 1, v: 1, ease: [...linearEase] },
        ],
        blend: [
            { t: 0, v: 0 },
            { t: 0.1843773674242424, v: 0, ease: [...linearEase] },
            { t: 0.4, v: 1, ease: [0.7214676270051275, 0.0022983870967742347, 0.24772120906026646, 0.9881451612903226] },
            { t: 1, v: 1, ease: [...linearEase] },
        ],
    },
};

export const trackInfo = {
    rotation: { label: "Rotation", scale: 360, unit: "°" },
    size: { label: "Size", scale: 100, unit: "%" },
    blend: { label: "Pose blend", scale: 100, unit: "%" },
};

const bezier = (first, second, t) => {
    const inverse = 1 - t;
    return 3 * first * inverse ** 2 * t + 3 * second * inverse * t ** 2 + t ** 3;
};

const derivative = (first, second, t) => {
    const inverse = 1 - t;
    return 3 * (first * inverse ** 2 + 2 * (second - first) * inverse * t + (1 - second) * t ** 2);
};

function parameterAt(x, x1, x2) {
    if (x <= 0 || x >= 1) return clamp(x, 0, 1);
    let lo = 0, hi = 1, t = x;
    for (let i = 0; i < 24; i++) {
        const error = bezier(x1, x2, t) - x;
        if (Math.abs(error) < 1e-8) return t;
        if (error < 0) lo = t;
        else hi = t;
        const next = t - error / derivative(x1, x2, t);
        t = next > lo && next < hi ? next : (lo + hi) / 2;
    }
    return t;
}

function trackSegment(keys, t) {
    const next = keys.findIndex((key, index) => index > 0 && t <= key.t);
    const i = next === -1 ? keys.length - 1 : next;
    return [keys[i - 1], keys[i]];
}

export function sampleTrack(keys, t) {
    const [a, b] = trackSegment(keys, t);
    const [x1, y1, x2, y2] = b.ease;
    const parameter = parameterAt((t - a.t) / (b.t - a.t), x1, x2);
    return a.v + (b.v - a.v) * bezier(y1, y2, parameter);
}

export function sampleSpeed(a, b, t, duration) {
    const [x1, y1, x2, y2] = b.ease;
    const parameter = parameterAt((t - a.t) / (b.t - a.t), x1, x2);
    return (b.v - a.v) / ((b.t - a.t) * duration)
        * derivative(y1, y2, parameter) / Math.max(1e-6, derivative(x1, x2, parameter));
}

export function timeForValue(keys, value) {
    let lo = 0, hi = 1;
    for (let i = 0; i < 24; i++) {
        const middle = (lo + hi) / 2;
        if (sampleTrack(keys, middle) < value) lo = middle;
        else hi = middle;
    }
    return hi;
}

export function valueLimits(keys, index, track) {
    if (track !== "rotation") return [0, 1];
    return [keys[index - 1].v, keys[index + 1].v];
}

export function normaliseEase(ease) {
    if (!Array.isArray(ease) || ease.length !== 4 || !ease.every(Number.isFinite)) return [...linearEase];
    if (ease[0] === 0 && ease[1] === 0 && ease[2] === 1 && ease[3] === 1) return [...linearEase];
    return ease.map((value, index) => index % 2 ? clamp(value, 0, 1) : clamp(value, 0.01, 0.99));
}

export function splitSegment(a, b) {
    const [x1, y1, x2, y2] = b.ease;
    const t = parameterAt(0.5, x1, x2);
    const between = (from, to) => from.map((value, i) => value + (to[i] - value) * t);
    const p0 = between([0, 0], [x1, y1]);
    const p1 = between([x1, y1], [x2, y2]);
    const p2 = between([x2, y2], [1, 1]);
    const left = between(p0, p1), right = between(p1, p2), middle = between(left, right);
    const remap = (first, second, start, end) => normaliseEase(
        [first, second].flatMap(point => point.map((value, i) => (value - start[i]) / (end[i] - start[i]))),
    );
    b.ease = remap(right, p2, middle, [1, 1]);
    return {
        t: (a.t + b.t) / 2,
        v: a.v + (b.v - a.v) * middle[1],
        ease: remap(p0, left, [0, 0], middle),
    };
}

export const cloneSettings = settings => JSON.parse(JSON.stringify(settings));

// Keep existing browser presets, with ordered keys, safe controls and fixed endpoints.
export function normaliseSettings(input) {
    const settings = cloneSettings(flipDefaults);
    for (const [name, { min, max }] of Object.entries(fields)) {
        if (Number.isFinite(input?.[name])) settings[name] = clamp(input[name], min, max);
    }
    for (const [name, defaults] of Object.entries(settings.tracks)) {
        const keys = input?.tracks?.[name];
        if (!Array.isArray(keys) || keys.length < 2) continue;
        const middle = keys.slice(1, -1).filter(key => Number.isFinite(key?.t) && Number.isFinite(key.v))
            .sort((a, b) => a.t - b.t);
        const first = { ...defaults[0] };
        const last = { ...defaults.at(-1), ease: normaliseEase(keys.at(-1)?.ease) };
        const track = [first];
        for (const key of middle) {
            const previous = track.at(-1);
            if (key.t < previous.t + keySpacing || key.t > 1 - keySpacing) continue;
            const min = name === "rotation" ? previous.v : 0;
            track.push({ t: key.t, v: clamp(key.v, min, 1), ease: normaliseEase(key.ease) });
        }
        track.push(last);
        settings.tracks[name] = track;
    }
    return settings;
}
