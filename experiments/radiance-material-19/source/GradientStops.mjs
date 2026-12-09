export const GRADIENT_SIZE = 1000;
export const MAX_GRADIENT_STOPS = 40;

const layouts = {
    prism: [
        [0, "lemon"], [75, "gold"], [125, "rose"], [170, "violet"], [220, "pink"], [279, "amber"],
        [337, "yellow"], [447, "lemon"], [506, "orange"], [556, "rose"], [601, "blue"], [642, "pink"],
        [706, "amber"], [780, "lemon"], [849, "gold"], [903, "pink"], [954, "yellow"],
    ],
    powder: [
        [0, "gold"], [81, "lemon"], [169, "amber"], [227, "rose"], [278, "violet"], [332, "pink"],
        [393, "yellow"], [486, "lemon"], [575, "gold"], [627, "pink"], [668, "blue"], [717, "rose"],
        [773, "amber"], [859, "yellow"], [936, "lemon"],
    ],
    opal: [
        [0, "lemon"], [109, "yellow"], [179, "amber"], [241, "rose"], [287, "blue"], [321, "violet"],
        [373, "rose"], [435, "amber"], [495, "lemon"], [578, "yellow"], [633, "pink"], [683, "violet"],
        [727, "rose"], [785, "amber"], [850, "lemon"], [918, "gold"], [968, "pink"],
    ],
};

export function validGradientStops(stops) {
    if (!Array.isArray(stops) || stops.length < 2 || stops.length > MAX_GRADIENT_STOPS) return false;
    const seen = new Set();
    for (const stop of stops) {
        if (!stop || !Number.isInteger(stop.position) || stop.position < 0 || stop.position >= GRADIENT_SIZE
            || typeof stop.color !== "string" || !/^#[0-9a-f]{6}$/i.test(stop.color) || seen.has(stop.position)) return false;
        seen.add(stop.position);
    }
    return true;
}

function mixColor(a, b, weight) {
    let hex = "#";
    for (let i = 1; i <= 5; i += 2) {
        const from = parseInt(a.slice(i, i + 2), 16);
        const to = parseInt(b.slice(i, i + 2), 16);
        hex += Math.round(from + (to - from) * weight).toString(16).padStart(2, "0");
    }
    return hex;
}

export function gradientStopsFor(settings) {
    if (settings.gradientStops) return settings.gradientStops;
    const { gradientStyle, flowYellow: yellow, flowRose: rose, flowAmber: orange,
        gradientViolet, gradientAccent, gradientAccentAmount } = settings;
    const violet = mixColor(rose, gradientViolet, gradientAccentAmount);
    const colors = {
        yellow, rose, orange, violet,
        lemon: mixColor(yellow, "#fff4bc", 0.38),
        gold: mixColor(yellow, orange, 0.17),
        amber: mixColor(orange, yellow, 0.47),
        pink: mixColor(rose, orange, 0.15),
        blue: mixColor(violet, gradientAccent, gradientAccentAmount * 0.79),
    };
    return layouts[gradientStyle].map(([position, tone]) => ({ position, color: colors[tone] }));
}

export function shuffleGradientStops(stops) {
    const ordered = [...stops].sort((a, b) => a.position - b.position);
    const sizes = ordered.map(({ position }, i) => {
        const next = ordered[i + 1]?.position ?? (ordered[0].position + GRADIENT_SIZE);
        return (next - position) * (0.67 + Math.random() * 0.74);
    });
    const sum = sizes.reduce((total, size) => total + size, 0);
    const minGap = 7;
    const room = GRADIENT_SIZE - minGap * stops.length;
    const offset = Math.floor(Math.random() * GRADIENT_SIZE);
    let traveled = 0;
    return ordered.map(({ color }, i) => {
        const position = (offset + i * minGap + Math.round(traveled * room / sum)) % GRADIENT_SIZE;
        traveled += sizes[i];
        return { position, color };
    });
}
