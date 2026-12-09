import { editableScrollMetals, scrollMetalPresets } from "./ScrollMetals.js";
import { finalRoseSettings, frostedPrism } from "./PowderPresets.mjs";
import { validGradientStops } from "./GradientStops.mjs";

export const settingsPath = "/__save-settings";

// Easing curves offered for the site loop (the curves live in LoopScene.js).
export const loopEasingOptions = {
    Linear: "linear",
    "Sine In": "sineIn", "Sine Out": "sineOut", "Sine In Out": "sineInOut",
    "Quad In": "quadIn", "Quad Out": "quadOut", "Quad In Out": "quadInOut",
    "Cubic In": "cubicIn", "Cubic Out": "cubicOut", "Cubic In Out": "cubicInOut",
    "Quart In": "quartIn", "Quart Out": "quartOut", "Quart In Out": "quartInOut",
    "Quint In": "quintIn", "Quint Out": "quintOut", "Quint In Out": "quintInOut",
    "Expo In": "expoIn", "Expo Out": "expoOut", "Expo In Out": "expoInOut",
    "Back Out": "backOut",
};

export const materialOptions = {
    "01 · Soft Glow": "soft",
    "02 · Dream Gold": "dream",
    "03 · Polished Gold": "metal",
    "04 · Liquid Alloy": "liquid",
    "05 · Inner Gold": "inner",
    "06 · Directed Light": "directed",
    "07 · Light Vapor": "air",
    "08 · Hollow Glass": "glass",
    "09 · Painted": "painted",
    "10 · Frosted Glass": "frosted",
    "11 · Force Lines": "force",
    "12 · Field Lines": "field",
    "13 · Spirit": "spirit",
    "14 · Force Lines / Soft Shadow": "forceSoft",
    "15 · Powder Force A · Photo": "powderPearl",
    "16 · Powder Force B · Rose": "powderRose",
    "17 · Powder Force C · Champagne": "powderChampagne",
    "18 · Gradient Glass": "powderGradient",
    "19 · Powder Force · Scale": "powderScale",
};

export const materialFields = {
    coreColor: { label: "Core Color", initial: "#4e4f34" },
    edgeColor: { label: "Edge Color", initial: "#f2d2a1" },
    baseColor: { label: "Surface Color", initial: "#efbd72" },
    shadeColor: { label: "Dark Reflection Color", initial: "#b77942" },
    reflectionColor: { label: "Highlight Color", initial: "#fff1cb" },
    surfaceWeight: { label: "Surface Detail", initial: 0.26, min: 0, max: 1, step: 0.01 },
    roughness: { label: "Reflection Softness", initial: 0.61, min: 0.05, max: 1, step: 0.01 },
    reflectionStrength: { label: "Reflection Strength", initial: 0.72, min: 0, max: 3, step: 0.01 },
    reflectionAngle: { label: "Reflection Angle", initial: -18, min: -180, max: 180, step: 1 },
    shadeStrength: { label: "Dark Reflection Depth", initial: 0.38, min: 0, max: 1, step: 0.01 },
    lightBackgroundContrast: { label: "Light Background Contrast", initial: 0.22, min: 0, max: 1, step: 0.01 },
    falloff: { label: "Falloff", initial: 3, min: 0.1, max: 6, step: 0.05 },
    glowIntensity: { label: "Glow Intensity", initial: 1.5, min: 0, max: 10, step: 0.05 },
    bloomStrength: { label: "Bloom Strength", initial: 0.4, min: 0, max: 5, step: 0.05 },
    bloomRadius: { label: "Bloom Radius", initial: 0.26, min: 0, max: 1, step: 0.01 },
    bloomThreshold: { label: "Bloom Threshold", initial: 0.8, min: 0, max: 2, step: 0.01 },
};

const materialOverrides = {
    soft: {},
    dream: {
        coreColor: "#ce8d44", edgeColor: "#ffe4ab", baseColor: "#e5a33e",
        shadeColor: "#a45322", reflectionColor: "#fff3ce",
        surfaceWeight: 0.58, roughness: 0.43, reflectionStrength: 1.02, reflectionAngle: -23,
        shadeStrength: 0.67, lightBackgroundContrast: 0.24,
        falloff: 2.7, glowIntensity: 1.14, bloomStrength: 0.55, bloomRadius: 0.35, bloomThreshold: 0.74,
    },
    metal: {
        coreColor: "#e1a23e", edgeColor: "#ffe4a4", baseColor: "#d79933",
        shadeColor: "#773d1b", reflectionColor: "#fff1c2",
        surfaceWeight: 0.93, roughness: 0.27, reflectionStrength: 1.42, reflectionAngle: -24,
        shadeStrength: 0.94, lightBackgroundContrast: 0.19,
        falloff: 3.5, glowIntensity: 0.48, bloomStrength: 0.26, bloomRadius: 0.23, bloomThreshold: 0.88,
    },
};

export const liquidMaterialFields = {
    goldColor: { label: "Gold", initial: "#d99836" },
    silverColor: { label: "Silver", initial: "#b7bfc9" },
    shadowColor: { label: "Deep Reflection", initial: "#241c17" },
    glowColor: { label: "Glow Color", initial: "#ffdf93" },
    foldDepth: { label: "Fold Depth", initial: 0.79, min: 0, max: 1.5, step: 0.01 },
    flowBend: { label: "Flow Bend", initial: 1.21, min: 0, max: 1.8, step: 0.01 },
    flowPhase: { label: "Flow Rotation (°)", initial: 24, min: -180, max: 180, step: 1 },
    highlightWidth: { label: "Highlight Width", initial: 0.17, min: 0.04, max: 0.5, step: 0.01 },
    highlightIntensity: { label: "Highlight Intensity", initial: 1.9, min: 0, max: 4, step: 0.01 },
    glowIntensity: { ...materialFields.glowIntensity, initial: 0.93 },
    bloomStrength: { ...materialFields.bloomStrength, initial: 0.55 },
    bloomRadius: { ...materialFields.bloomRadius, initial: 0.32 },
    bloomThreshold: { ...materialFields.bloomThreshold, initial: 0.8 },
    lightBackgroundContrast: { ...materialFields.lightBackgroundContrast, initial: 0.21 },
};

const arcRotation = { label: "Arc Rotation (°)", initial: 0, min: -180, max: 180, step: 1 };
const bandWidth = { label: "Band Width", initial: 0.76, min: 0.2, max: 1.6, step: 0.01 };

const referenceFields = {
    inner: {
        lightColor: { label: "Pale Yellow", initial: "#fff1ac" },
        goldColor: { label: "Light Gold", initial: "#c5a354" },
        shadowColor: { label: "Muted Shadow", initial: "#534329" },
        arcRotation: { ...arcRotation, initial: -18 },
        bandWidth,
        edgeHighlight: { label: "Edge Highlight", initial: 0.76, min: 0, max: 2, step: 0.01 },
        glowIntensity: { ...materialFields.glowIntensity, initial: 1.12 },
        bloomStrength: { ...materialFields.bloomStrength, initial: 0.32 },
        bloomRadius: { ...materialFields.bloomRadius, initial: 0.31 },
        bloomThreshold: { ...materialFields.bloomThreshold, initial: 0.81 },
    },
    directed: {
        lightColor: { label: "Highlight Color", initial: "#fff3c5" },
        goldColor: { label: "Gold Reflection", initial: "#a57b41" },
        shadowColor: { label: "Shadow Reflection", initial: "#34251a" },
        arcRotation: { ...arcRotation, initial: 14 },
        bandWidth: { ...bandWidth, label: "Highlight Length", initial: 0.72 },
        fillLight: { label: "Shadow Fill", initial: 0.52, min: 0, max: 1.5, step: 0.01 },
        glowIntensity: { ...materialFields.glowIntensity, initial: 2.42 },
        bloomStrength: { ...materialFields.bloomStrength, initial: 0.65 },
        bloomRadius: { ...materialFields.bloomRadius, initial: 0.31 },
        bloomThreshold: { ...materialFields.bloomThreshold, initial: 0.62 },
    },
    air: {
        lightColor: { label: "White Core", initial: "#fff9dc" },
        goldColor: { label: "Golden Glow", initial: "#efb92b" },
        arcRotation: { ...arcRotation, initial: -28 },
        edgeSoftness: { label: "Edge Softness", initial: 0.72, min: 0.1, max: 1, step: 0.01 },
        flowContrast: { label: "Flow Contrast", initial: 0.84, min: 0, max: 1, step: 0.01 },
        glowIntensity: { ...materialFields.glowIntensity, initial: 2.02 },
        bloomStrength: { ...materialFields.bloomStrength, initial: 0.84 },
        bloomRadius: { ...materialFields.bloomRadius, initial: 0.56 },
        bloomThreshold: { ...materialFields.bloomThreshold, initial: 0.54 },
    },
};

// Hollow glass keeps its own studio, so every light and the wall itself are tunable here.
// `folder` groups the controls in the debug panel.
const glassField = (folder, label, initial, range) => ({ folder, label, initial, ...range });
const angle = { min: -180, max: 180, step: 1 };
const elevation = { min: -90, max: 90, step: 1 };
export const glassMaterialFields = {
    tintColor: glassField("Glass", "Glass Tint", "#fff000"),
    tintDensity: glassField("Glass", "Tint Density", 0.8, { min: 0, max: 4, step: 0.01 }),
    wallThickness: glassField("Glass", "Wall Thickness", 0.3, { min: 0.03, max: 0.95, step: 0.005 }),
    ior: glassField("Glass", "Refraction (IOR)", 1.45, { min: 1, max: 2.4, step: 0.01 }),
    refractionDepth: glassField("Glass", "Refraction Depth", 3, { min: 0, max: 20, step: 0.05 }),
    dispersion: glassField("Glass", "Dispersion", 0.6, { min: 0, max: 1.5, step: 0.01 }),
    blur: glassField("Glass", "Blur (px)", 2, { min: 0, max: 40, step: 0.1 }),
    seeThrough: glassField("Glass", "See-Through", 0.3, { min: 0, max: 1, step: 0.01 }),
    frostBlur: glassField("Glass", "See-Through Blur (px)", 6, { min: 0, max: 40, step: 0.1 }),
    frostSplit: glassField("Glass", "See-Through Dispersion (px)", 1.5, { min: 0, max: 12, step: 0.05 }),
    transmission: glassField("Glass", "Transmission", 1, { min: 0, max: 2, step: 0.01 }),
    reflectionStrength: glassField("Glass", "Reflection Strength", 1, { min: 0, max: 4, step: 0.01 }),
    iridescence: glassField("Glass", "Iridescence", 0, { min: 0, max: 1, step: 0.01 }),
    filmThickness: glassField("Glass", "Film Thickness", 0.6, { min: 0, max: 3, step: 0.01 }),

    glowColor: glassField("Glow & Bloom", "Body Glow", "#fff000"),
    glowHalftone: glassField("Glow & Bloom", "Halftone Color", "#ff7a00"),
    halftoneSpread: glassField("Glow & Bloom", "Halftone Spread", 1.8, { min: 1, max: 8, step: 0.05 }),
    halftoneMix: glassField("Glow & Bloom", "Halftone In Glass", 0.85, { min: 0, max: 1, step: 0.01 }),
    glowDensity: glassField("Glow & Bloom", "Glow Density", 0.45, { min: 0, max: 6, step: 0.01 }),
    glowContrast: glassField("Glow & Bloom", "Glow Contrast", 2, { min: 0.2, max: 8, step: 0.05 }),
    glowIntensity: { ...materialFields.glowIntensity, folder: "Glow & Bloom", initial: 0.6 },
    glowSoftness: glassField("Glow & Bloom", "Glow Softness", 0.6, { min: 0, max: 2, step: 0.01 }),
    rimColor: glassField("Glow & Bloom", "Rim Color", "#fff000"),
    rimPower: glassField("Glow & Bloom", "Rim Falloff", 3.2, { min: 0.5, max: 12, step: 0.05 }),
    rimIntensity: glassField("Glow & Bloom", "Rim Intensity", 0.25, { min: 0, max: 6, step: 0.01 }),
    causticColor: glassField("Glow & Bloom", "Caustic Color", "#fff7a1"),
    causticFocus: glassField("Glow & Bloom", "Caustic Focus", 9, { min: 0.3, max: 24, step: 0.1 }),
    causticIntensity: glassField("Glow & Bloom", "Caustic Intensity", 0.6, { min: 0, max: 6, step: 0.01 }),
    bloomStrength: { ...materialFields.bloomStrength, folder: "Glow & Bloom", initial: 0 },
    bloomRadius: { ...materialFields.bloomRadius, folder: "Glow & Bloom", initial: 0.3 },
    bloomThreshold: { ...materialFields.bloomThreshold, folder: "Glow & Bloom", initial: 0.85 },

    roomBrightness: glassField("Studio", "Room Brightness", 1, { min: 0, max: 4, step: 0.01 }),
    panelColor: glassField("Studio", "Panel Color", "#ffffff"),
    panelIntensity: glassField("Studio", "Panel Intensity", 1, { min: 0, max: 4, step: 0.01 }),
    panelSoftness: glassField("Studio", "Panel Softness", 0.04, { min: 0, max: 0.6, step: 0.005 }),
    studioYaw: glassField("Studio", "Rotate (°)", 0, angle),
    studioPitch: glassField("Studio", "Tilt (°)", 0, elevation),

    keyColor: glassField("Key Light", "Color", "#fffbe6"),
    keyIntensity: glassField("Key Light", "Intensity", 0, { min: 0, max: 12, step: 0.01 }),
    keyAzimuth: glassField("Key Light", "Azimuth (°)", 32, angle),
    keyElevation: glassField("Key Light", "Elevation (°)", 52, elevation),
    keySize: glassField("Key Light", "Size", 0.62, { min: 0.02, max: 1.6, step: 0.01 }),
    keySoftness: glassField("Key Light", "Softness", 0.7, { min: 0, max: 1, step: 0.01 }),

    backColor: glassField("Back Light", "Color", "#fff1cc"),
    backIntensity: glassField("Back Light", "Intensity", 0, { min: 0, max: 12, step: 0.01 }),
    backAzimuth: glassField("Back Light", "Azimuth (°)", 150, angle),
    backElevation: glassField("Back Light", "Elevation (°)", 62, elevation),
    backSize: glassField("Back Light", "Size", 0.42, { min: 0.02, max: 1.6, step: 0.01 }),
    backSoftness: glassField("Back Light", "Softness", 0.8, { min: 0, max: 1, step: 0.01 }),

    streakColor: glassField("Highlights", "Color", "#ffffff"),
    streakIntensity: glassField("Highlights", "Streak Intensity", 0, { min: 0, max: 12, step: 0.01 }),
    streakWidth: glassField("Highlights", "Streak Width", 0.06, { min: 0.005, max: 0.6, step: 0.005 }),
    streakLength: glassField("Highlights", "Streak Length", 1.1, { min: 0.05, max: 3, step: 0.01 }),
    streakAngle: glassField("Highlights", "Streak Angle (°)", 18, angle),
    sparkle: glassField("Highlights", "Sparkle", 0, { min: 0, max: 30, step: 0.1 }),
    sparkleSize: glassField("Highlights", "Sparkle Size", 0.045, { min: 0.005, max: 0.3, step: 0.001 }),

    ambientTop: glassField("Environment", "Ambient Top", "#2a1405"),
    ambientBottom: glassField("Environment", "Ambient Bottom", "#000000"),
    ambientIntensity: glassField("Environment", "Ambient Intensity", 0, { min: 0, max: 6, step: 0.01 }),
};

// Painted glass: the hollow-glass optics of 08 drawn with one airbrushed palette.
const unit = { min: 0, max: 1, step: 0.01 };
const range = (min, max, step = 0.01) => ({ min, max, step });
export const paintedMaterialFields = {
    shadowColor: glassField("Palette", "Shadow", "#06200d"),
    bodyColor: glassField("Palette", "Body", "#35d64a"),
    lightColor: glassField("Palette", "Light", "#a6f7a4"),
    highlightColor: glassField("Palette", "Highlight", "#f4fff1"),
    terminator: glassField("Palette", "Ramp Midpoint", 0.45, unit),
    softness: glassField("Palette", "Gradient Softness", 0.5, range(0.01, 1)),
    lightSpread: glassField("Palette", "Light Color Amount", 0.25, range(0, 2)),
    toonSteps: glassField("Palette", "Toon Steps (0 = smooth)", 0, range(0, 12, 1)),
    toonSoftness: glassField("Palette", "Toon Step Softness", 0.3, unit),
    brightness: glassField("Palette", "Brightness", 1, range(0, 3)),

    wallThickness: glassField("Glass", "Wall Thickness", 0.4, range(0.03, 0.95, 0.005)),
    ior: glassField("Glass", "Refraction (IOR)", 1.45, range(1, 2.4)),
    refractionDepth: glassField("Glass", "Refraction Depth", 3, range(0, 20, 0.05)),
    blur: glassField("Glass", "Blur (px)", 2, range(0, 40, 0.1)),
    seeThrough: glassField("Glass", "See-Through", 0.3, unit),
    frostBlur: glassField("Glass", "See-Through Blur (px)", 6, range(0, 40, 0.1)),
    tint: glassField("Glass", "Glass Tint", 0.5, unit),
    transmission: glassField("Glass", "Transmission", 1, range(0, 2)),

    lightAzimuth: glassField("Body Glow", "Light Azimuth (°)", -35, angle),
    lightElevation: glassField("Body Glow", "Light Elevation (°)", 45, elevation),
    glowIntensity: glassField("Body Glow", "Glow Intensity", 1.1, range(0, 4)),
    glowDensity: glassField("Body Glow", "Glow Density", 0.6, range(0, 6)),
    glowContrast: glassField("Body Glow", "Glow Contrast", 2.2, range(0.2, 6, 0.05)),
    glowOpacity: glassField("Body Glow", "Glow Opacity", 0.85, unit),
    lightShaping: glassField("Body Glow", "Light Shaping", 0.5, unit),
    causticIntensity: glassField("Body Glow", "Inner Spot Intensity", 1.1, range(0, 4)),
    causticSize: glassField("Body Glow", "Inner Spot Size", 0.5, range(0.05, 1.5)),
    spotAzimuth: glassField("Body Glow", "Inner Spot Azimuth (°)", -20, angle),
    spotElevation: glassField("Body Glow", "Inner Spot Elevation (°)", 20, elevation),

    reflectionStrength: glassField("Reflections", "Reflection Strength", 1, range(0, 4)),
    gloss: glassField("Reflections", "Gloss", 0.15, unit),
    skyIntensity: glassField("Reflections", "Sky Gradient", 0.4, range(0, 3)),
    highlightSize: glassField("Reflections", "Highlight Size", 0.35, range(0.05, 1.5)),
    highlightIntensity: glassField("Reflections", "Highlight Intensity", 1, range(0, 4)),
    streakIntensity: glassField("Reflections", "Streak Intensity", 1.2, range(0, 6)),
    streakWidth: glassField("Reflections", "Streak Width", 0.05, range(0.005, 0.6, 0.005)),
    streakLength: glassField("Reflections", "Streak Length", 1.1, range(0.05, 3)),
    streakAngle: glassField("Reflections", "Streak Angle (°)", 80, angle),
    horizonStrength: glassField("Reflections", "Dark Band Strength", 0.6, unit),
    horizonHeight: glassField("Reflections", "Dark Band Height", -0.15, range(-1, 1)),
    horizonWidth: glassField("Reflections", "Dark Band Width", 0.25, range(0.01, 1)),
    innerReflection: glassField("Reflections", "Inner Reflection", 1, range(0, 3)),

    rimColor: glassField("Rim & Bevel", "Rim Color", "#ffffff"),
    rimIntensity: glassField("Rim & Bevel", "Rim Line Intensity", 1, range(0, 4)),
    rimWidth: glassField("Rim & Bevel", "Rim Line Width", 0.12, range(0, 0.8, 0.005)),
    rimSoftness: glassField("Rim & Bevel", "Rim Line Softness", 0.5, unit),
    rimLightBias: glassField("Rim & Bevel", "Rim Light Bias", 0.3, unit),
    rimGlow: glassField("Rim & Bevel", "Rim Glow", 0.2, range(0, 4)),
    rimPower: glassField("Rim & Bevel", "Rim Glow Falloff", 4, range(0.5, 12, 0.05)),
    bevelShine: glassField("Rim & Bevel", "Bevel Shine", 1.2, range(0, 3)),

    glintColor: glassField("Glint", "Color", "#ffffff"),
    glintIntensity: glassField("Glint", "Intensity", 1.5, range(0, 8)),
    glintSize: glassField("Glint", "Size", 0.05, range(0.005, 0.3, 0.001)),
    glintRays: glassField("Glint", "Rays", 2, range(0, 4)),
    glintAzimuth: glassField("Glint", "Azimuth (°)", 70, angle),
    glintElevation: glassField("Glint", "Elevation (°)", 32, elevation),

    grainAmount: glassField("Grain", "Grain Amount", 0.08, range(0, 0.5, 0.005)),
    grainSize: glassField("Grain", "Grain Size (px)", 1, range(0.5, 6, 0.05)),
    grainSpeed: glassField("Grain", "Grain Speed (fps, 0 = still)", 24, range(0, 60, 1)),

    bloomStrength: { ...materialFields.bloomStrength, folder: "Bloom", initial: 0.15 },
    bloomRadius: { ...materialFields.bloomRadius, folder: "Bloom", initial: 0.3 },
    bloomThreshold: { ...materialFields.bloomThreshold, folder: "Bloom", initial: 0.85 },
    lightBackgroundContrast: { ...materialFields.lightBackgroundContrast, folder: "Bloom", initial: 0.2 },
};

const frostedMatteFields = {
    roughness: glassField("Matte", "Roughness", 0.7, range(0.25, 1)),
    sheen: glassField("Matte", "Sheen", 0.15, range(0, 3)),
    edgeSheen: glassField("Matte", "Edge Sheen", 0.04, range(0, 2)),
    reliefAmount: glassField("Matte", "Relief", 0, unit),
};
const frostedMaterialFields = { ...glassMaterialFields, ...frostedMatteFields };

const hoverControls = {
    hoverBloom: glassField("Hover Bloom", "Enabled", false),
    hoverBloomBoost: glassField("Hover Bloom", "Boost", 1.25, range(0, 4, 0.05)),
    hoverBloomRadius: glassField("Hover Bloom", "Radius (px)", 84, range(16, 200, 1)),
    hoverBloomFalloff: glassField("Hover Bloom", "Falloff", 0.65, range(0.1, 1, 0.01)),
    hoverBloomFade: glassField("Hover Bloom", "Fade (s)", 0.21, range(0.04, 1.25, 0.01)),
    cursorGas: glassField("Cursor Gas", "Enabled", false),
    cursorGasRadius: glassField("Cursor Gas", "Radius (px)", 82, range(16, 200, 1)),
    cursorGasPush: glassField("Cursor Gas", "Spread (px)", 26, range(0, 65, 1)),
    cursorGasTurbulence: glassField("Cursor Gas", "Turbulence", 0.6, unit),
    cursorGasSpeed: glassField("Cursor Gas", "Flow Speed", 1.25, range(0, 4, 0.05)),
    cursorGasFade: glassField("Cursor Gas", "Fade (s)", 0.43, range(0.04, 1.5, 0.01)),
};

const fieldInteractionControls = {
    effectBlur: glassField("Softness", "Overall Blur (px)", 0, range(0, 9, 0.1)),
    lineEdgeBlur: glassField("Softness", "Line Edge Blur", 0, unit),
    ...hoverControls,
};

const emberFields = {
    emberReach: glassField("Embers", "Reach (× tube)", 0.85, range(0, 3, 0.05)),
    emberDensity: glassField("Embers", "Density", 0.77, unit),
    emberSize: glassField("Embers", "Size", 1.15, range(0.25, 2.5, 0.05)),
    emberSpeed: glassField("Embers", "Speed", 1, range(0, 3, 0.05)),
};

// 11 · Force Lines: an energy shell that dissolves and re-forms along glowing fronts around the tube.
// Integer counts keep every pattern seamless around the ring and the loop exact.
const forceField = (folder, label, initial, min, max, step = 0.01) => ({ folder, label, initial, min, max, step });
const haloShadowFields = {
    haloShadowColor: glassField("Halo Shadow", "Color", "#df660b"),
    haloShadowOpacity: glassField("Halo Shadow", "Opacity", 0.32, unit),
    haloShadowSoftness: glassField("Halo Shadow", "Softness (px)", 23, range(1, 100, 1)),
    haloShadowX: glassField("Halo Shadow", "Offset X (px)", 0, range(-60, 60, 1)),
    haloShadowY: glassField("Halo Shadow", "Offset Y (px)", 5, range(-60, 60, 1)),
};
const bloomSoftKnee = glassField("Bloom", "Soft Knee", 0.01, range(0.001, 1, 0.001));

export const forceMaterialFields = {
    bodyColor: glassField("Colors", "Shell", "#eb965a"),
    deepColor: glassField("Colors", "Shell Shadow", "#c96a86"),
    innerColor: glassField("Colors", "Inner Wall", "#ee9a78"),
    ghostColor: glassField("Colors", "Ghost Film & Rim", "#f2a6bc"),
    sheenColor: glassField("Colors", "Sheen", "#fff1b0"),
    lineColor: glassField("Colors", "Line Glow", "#ffad3a"),
    coreColor: glassField("Colors", "Line Core", "#fff4c4"),

    bands: forceField("Force Lines", "Fronts Around Tube", 1, 1, 6, 1),
    twist: forceField("Force Lines", "Spiral Twist (wraps)", 2, -8, 8, 1),
    coverage: forceField("Force Lines", "Coverage", 0.5, 0, 1),
    lineWidth: forceField("Force Lines", "Line Thickness", 0.07, 0.005, 0.4, 0.001),
    lineSoftness: forceField("Force Lines", "Line Softness", 0.9, 0, 3),
    lineIntensity: forceField("Force Lines", "Line Glow", 1.5, 0, 10),
    coreIntensity: forceField("Force Lines", "Hot Core", 1, 0, 10),
    backLines: forceField("Force Lines", "Inner Wall Lines", 0.55, 0, 2),

    cycle: forceField("Motion", "Loop Duration (s)", 3, 0.5, 20, 0.05),
    roll: forceField("Motion", "Roll (turns/loop, ± dir)", 1, -4, 4, 1),
    ringFlow: forceField("Motion", "Ring Flow (turns/loop)", 0, -4, 4, 1),
    breathing: forceField("Motion", "Breathing", 0.45, 0, 1.5),
    morph: forceField("Motion", "Shape Morph", 0.8, 0, 3),

    noiseScale: forceField("Noise", "Noise Scale", 0.8, 0.1, 4),
    noiseAmount: forceField("Noise", "Edge Distortion", 0.7, 0, 2.5),
    detail: forceField("Noise", "Edge Detail", 0.3, 0, 1),
    veinIntensity: forceField("Noise", "Veins", 0.35, 0, 2),
    veinScale: forceField("Noise", "Vein Scale", 1.2, 0.2, 6),

    filamentIntensity: forceField("Filaments", "Intensity", 0.45, 0, 4),
    filamentCount: forceField("Filaments", "Count Around Tube", 7, 0, 24, 1),
    filamentTwist: forceField("Filaments", "Spiral Twist (wraps)", 3, -12, 12, 1),
    filamentWidth: forceField("Filaments", "Width", 0.12, 0.02, 0.6),
    filamentFlow: forceField("Filaments", "Flow (turns/loop)", 1, -6, 6, 1),

    bodyOpacity: forceField("Shell & Light", "Shell Opacity", 0.85, 0, 1),
    ghostOpacity: forceField("Shell & Light", "Ghost Film Opacity", 0.22, 0, 1),
    innerOpacity: forceField("Shell & Light", "Inner Wall Opacity", 0.75, 0, 1),
    lightIntensity: forceField("Shell & Light", "Light", 0.85, 0, 3),
    ambient: forceField("Shell & Light", "Ambient", 0.35, 0, 1),
    lightAzimuth: glassField("Shell & Light", "Light Azimuth (°)", -30, angle),
    lightElevation: glassField("Shell & Light", "Light Elevation (°)", 45, elevation),
    rimIntensity: forceField("Shell & Light", "Rim", 0.7, 0, 4),
    rimPower: forceField("Shell & Light", "Rim Falloff", 2.5, 0.5, 8, 0.05),
    sheenIntensity: forceField("Shell & Light", "Sheen", 0.9, 0, 4),
    sheenSoftness: forceField("Shell & Light", "Sheen Softness", 0.55, 0, 1),
    brightness: forceField("Shell & Light", "Brightness", 1, 0, 3),

    bloomStrength: { ...materialFields.bloomStrength, folder: "Bloom", initial: 0.5 },
    bloomRadius: { ...materialFields.bloomRadius, folder: "Bloom", initial: 0.35 },
    bloomThreshold: { ...materialFields.bloomThreshold, folder: "Bloom", initial: 0.7 },
    bloomSoftKnee,
    ...haloShadowFields,
    lightBackgroundContrast: { ...materialFields.lightBackgroundContrast, folder: "Bloom", initial: 0.1 },
    flakeWidth: glassField("Surface Flakes", "Width", 0.195, range(0.04, 0.42, 0.005)),
    flakeBreakup: glassField("Surface Flakes", "Breakup", 0.61, unit),
    shellFill: glassField("Surface Flakes", "Shell Fill", 0.055, range(0, 1, 0.005)),
    silhouetteFade: glassField("Softness", "Silhouette Fade", 0.91, unit),
    ...emberFields,
    ...fieldInteractionControls,
};

const fieldMaterialFields = {
    filamentColor: glassField("Filaments", "Filament Color", "#f7ae24"),
    sparkColor: glassField("Filaments", "Flash Color", "#fff0a6"),
    traceColor: glassField("Filaments", "Trace Color", "#da5d96"),
    lineWidth: glassField("Filaments", "Width", 0.17, range(0.025, 0.32, 0.005)),
    lineDensity: { folder: "Filaments", label: "Density", initial: 2, options: { Open: 1, Layered: 2, Dense: 3 } },
    traceStrength: glassField("Filaments", "Trace Strength", 1.03, range(0, 2)),

    flowSpeed: glassField("Flow", "Speed / Direction", 1.35, range(-4, 4, 0.05)),
    flowBend: glassField("Flow", "Turbulence", 1.18, range(0, 2.5)),
    flowTwist: { folder: "Flow", label: "Winding", initial: 0, options: { Reverse: -1, Direct: 0, Spiral: 1 } },
    pulseStrength: glassField("Flow", "Flash Strength", 1, range(0, 2.5)),

    outsideReach: glassField("Outside the Mesh", "Reach", 2.25, range(0, 4, 0.05)),
    outsideIntensity: glassField("Outside the Mesh", "Intensity", 0.83, range(0, 2, 0.01)),
    bodyColor: glassField("Surface Mask", "Body Color", "#e5803c"),
    bodyOpacity: glassField("Surface Mask", "Mask Opacity", 0.26, unit),
    edgeFade: glassField("Surface Mask", "Edge Fade", 0.94, unit),

    glowIntensity: { ...materialFields.glowIntensity, folder: "Glow & Bloom", initial: 1.25 },
    bloomStrength: { ...materialFields.bloomStrength, folder: "Glow & Bloom", initial: 0.38 },
    bloomRadius: { ...materialFields.bloomRadius, folder: "Glow & Bloom", initial: 0.34 },
    bloomThreshold: { ...materialFields.bloomThreshold, folder: "Glow & Bloom", initial: 0.54 },
    bloomSoftKnee: { ...bloomSoftKnee, folder: "Glow & Bloom" },
    ...haloShadowFields,
    ...fieldInteractionControls,
};

// 13 · Spirit: a boiling, cel-shaded cloud of energy shaped like the ring (SpiritSurface.js).
const spiritMaterialFields = {
    coreColor: glassField("Palette", "Core", "#f4a9a8"),
    shadowColor: glassField("Palette", "Inner Patches", "#ec8fa6"),
    bodyColor: glassField("Palette", "Body", "#f0905e"),
    rimColor: glassField("Palette", "Rim", "#f8bf62"),
    highlightColor: glassField("Palette", "Highlight", "#fff0c4"),
    glowColor: glassField("Palette", "Haze", "#f6b08a"),

    bodySize: glassField("Shape", "Body Size", 0.95, range(0.3, 2.5)),
    wobble: glassField("Shape", "Edge Wobble", 0.5, range(0, 2)),
    warp: glassField("Shape", "Swirl", 0.6, range(0, 3)),
    cloudReach: glassField("Shape", "Cloud Reach (× tube)", 3, range(1.5, 5, 0.05)),
    noiseScale: glassField("Shape", "Noise Scale", 0.7, range(0.1, 3)),
    octaves: glassField("Shape", "Noise Detail (octaves)", 2, range(1, 5, 1)),

    dissolve: glassField("Dissolve", "Edge Breakup", 0.4, range(0, 2)),
    breakScale: glassField("Dissolve", "Breakup Scale", 1.3, range(0.5, 8, 0.05)),
    edgeSoftness: glassField("Dissolve", "Edge Softness", 0.2, range(0.005, 0.6, 0.005)),
    glowSpread: glassField("Dissolve", "Haze Reach", 0.7, range(0.05, 2.5)),
    glowOpacity: glassField("Dissolve", "Haze Opacity", 0.55, unit),
    glowBreakup: glassField("Dissolve", "Haze Breakup", 0.6, unit),

    bands: glassField("Toon", "Tone Bands", 4, range(1, 12, 1)),
    bandSoftness: glassField("Toon", "Band Softness", 0.2, unit),
    grain: glassField("Toon", "Grain", 0.3, unit),
    rimWidth: glassField("Toon", "Rim Width", 0.75, range(0.05, 1)),
    contrast: glassField("Toon", "Contrast", 1, range(0.3, 3)),
    blotches: glassField("Toon", "Inner Patches", 0.55, unit),

    lightAmount: glassField("Light", "Top Light", 0.6, range(0, 1.5)),
    lightAzimuth: glassField("Light", "Light Azimuth (°)", -15, angle),
    lightElevation: glassField("Light", "Light Elevation (°)", 70, elevation),

    flowSpeed: glassField("Motion", "Flow Speed", 0.35, range(-3, 3)),
    flowDirection: glassField("Motion", "Flow Direction (° 0 = along ring, 90 = rise)", 60, angle),
    morphSpeed: glassField("Motion", "Morph Speed", 0.9, range(0, 4)),
    stepRate: glassField("Motion", "Frame Steps (fps, 0 = smooth)", 12, range(0, 30, 1)),
    stepBlend: glassField("Motion", "Step Smoothing", 0.4, unit),

    opacity: glassField("Opacity & Glow", "Opacity", 1, unit),
    coreOpacity: glassField("Opacity & Glow", "Core Opacity", 0.4, unit),
    brightness: glassField("Opacity & Glow", "Brightness", 1, range(0, 2)),
    bloomStrength: { ...materialFields.bloomStrength, folder: "Opacity & Glow", initial: 0.15 },
    bloomRadius: { ...materialFields.bloomRadius, folder: "Opacity & Glow", initial: 0.35 },
    bloomThreshold: { ...materialFields.bloomThreshold, folder: "Opacity & Glow", initial: 0.85 },
    lightBackgroundContrast: { ...materialFields.lightBackgroundContrast, folder: "Opacity & Glow", initial: 0 },
    trailReach: glassField("Field Trails", "Reach (× tube)", 1.28, range(0, 3, 0.01)),
    trailIntensity: glassField("Field Trails", "Intensity", 0.82, range(0, 2, 0.01)),
    trailSpeed: glassField("Field Trails", "Speed", 1.05, range(-4, 4, 0.05)),
    ...emberFields,
    ...hoverControls,
};

// 15–17 · Powder Force: the frosted glass of 10 at rest (soft, slightly see-through, studio highlights,
// a pink glow on the page), force lines around the tube, and a hover that grows from the cursor into
// polished metal while the bloom swells along the ring (PowderForceSurface.js).
// The three presets share the controls and differ only in their starting values.
const withInitial = (fields, initial) => Object.fromEntries(Object.entries(fields).map(([key, field]) => [
    key, Object.hasOwn(initial, key) ? { ...field, initial: initial[key] } : field,
]));
const powderControls = {
    ...frostedMaterialFields,
    metalAmount: glassField("Hover Metal", "Metal on Hover", 1, unit),
    hoverMetalRadius: glassField("Hover Metal", "Metal Spot Radius (px)", 220, range(20, 700, 1)),
    hoverMetalSoftness: glassField("Hover Metal", "Metal Spot Softness", 0.75, range(0.05, 1)),
    hoverGrowStart: glassField("Hover Metal", "Grow From (× radius)", 0.2, unit),
    metalSky: glassField("Hover Metal", "Reflection Sky", "#f7dcc0"),
    metalMid: glassField("Hover Metal", "Reflection Body", "#eea886"),
    metalGround: glassField("Hover Metal", "Reflection Floor", "#8a5444"),
    metalBlushColor: glassField("Hover Metal", "Pink Tint", "#ec98b8"),
    metalBlush: glassField("Hover Metal", "Keep Pink", 0.4, unit),
    metalSoftness: glassField("Hover Metal", "Reflection Softness", 0.35, unit),
    metalSpecular: glassField("Hover Metal", "Glint", 1.2, range(0, 4)),
    horizon: glassField("Hover Metal", "Horizon Line", 0.55, range(0, 3)),
    horizonWidth: glassField("Hover Metal", "Horizon Width", 0.07, range(0.01, 0.4, 0.005)),
    metalBrightness: glassField("Hover Metal", "Metal Brightness", 0.95, range(0.3, 2)),
    metalSeeThrough: glassField("Hover Metal", "See-Through on Hover", 0, unit),

    // The Shell & Light look of 11 (values as tuned there), blended in only where the cursor hovers.
    shellHoverAmount: glassField("Hover Glow · Shell & Light", "Glow on Hover", 1, range(0, 2)),
    shellBodyColor: glassField("Hover Glow · Shell & Light", "Shell", "#ffffff"),
    shellDeepColor: glassField("Hover Glow · Shell & Light", "Shell Shadow", "#b2b2b2"),
    shellInnerColor: glassField("Hover Glow · Shell & Light", "Inner Wall", "#ffd4c2"),
    shellGhostColor: glassField("Hover Glow · Shell & Light", "Ghost Film & Rim", "#d23360"),
    shellSheenColor: glassField("Hover Glow · Shell & Light", "Sheen Color", "#c7bf8b"),
    shellOpacity: glassField("Hover Glow · Shell & Light", "Shell Opacity", 0, unit),
    shellGhostOpacity: glassField("Hover Glow · Shell & Light", "Ghost Film Opacity", 0.24, unit),
    shellInnerOpacity: glassField("Hover Glow · Shell & Light", "Inner Wall Opacity", 0.75, unit),
    shellLight: glassField("Hover Glow · Shell & Light", "Light", 0.75, range(0, 3)),
    shellAmbient: glassField("Hover Glow · Shell & Light", "Ambient", 0.49, unit),
    shellLightAzimuth: glassField("Hover Glow · Shell & Light", "Light Azimuth (°)", -98, angle),
    shellLightElevation: glassField("Hover Glow · Shell & Light", "Light Elevation (°)", 45, elevation),
    shellRim: glassField("Hover Glow · Shell & Light", "Rim", 0, range(0, 4)),
    shellRimPower: glassField("Hover Glow · Shell & Light", "Rim Falloff", 0.5, range(0.5, 8, 0.05)),
    shellSheen: glassField("Hover Glow · Shell & Light", "Sheen", 1.22, range(0, 4)),
    shellSheenSoftness: glassField("Hover Glow · Shell & Light", "Sheen Softness", 0.22, unit),
    shellBrightness: glassField("Hover Glow · Shell & Light", "Brightness", 1.01, range(0, 3)),

    lineColor: glassField("Force Lines", "Line Color", "#ff8a3c"),
    coreColor: glassField("Force Lines", "Hot Core (hover)", "#fff3cf"),
    bands: glassField("Force Lines", "Fronts Around Tube", 3, range(1, 6, 1)),
    twist: glassField("Force Lines", "Spiral Twist (wraps)", 2, range(-8, 8, 1)),
    coverage: glassField("Force Lines", "Position", 0.5, unit),
    lineWidth: glassField("Force Lines", "Thickness", 0.1, range(0.01, 0.4, 0.005)),
    lineSoftness: glassField("Force Lines", "Softness", 0.7, range(0, 3)),
    lineBase: glassField("Force Lines", "Paint at Rest", 0.2, unit),
    lineLift: glassField("Force Lines", "Glow at Rest", 0.15, range(0, 2)),
    lineHover: glassField("Force Lines", "Glow on Hover", 2.2, range(0, 8)),
    coreHover: glassField("Force Lines", "Hot Core on Hover", 1.6, range(0, 8)),
    cycle: glassField("Force Lines", "Loop Duration (s)", 9, range(1, 30, 0.1)),
    roll: glassField("Force Lines", "Roll (turns/loop, ± dir)", 1, range(-4, 4, 1)),
    ringFlow: glassField("Force Lines", "Ring Flow (turns/loop)", 0, range(-4, 4, 1)),
    morph: glassField("Force Lines", "Shape Morph", 1, range(0, 3)),
    noiseScale: glassField("Force Lines", "Noise Scale", 0.3, range(0.05, 2)),
    noiseAmount: glassField("Force Lines", "Edge Distortion", 0.8, range(0, 2.5)),
    detail: glassField("Force Lines", "Edge Detail", 0.3, unit),

    bloomSoftKnee: { ...bloomSoftKnee, folder: "Glow & Bloom", initial: 0.05 },
    lightBackgroundContrast: { ...materialFields.lightBackgroundContrast, folder: "Glow & Bloom", initial: 0 },
    ...haloShadowFields,
    haloShadowColor: { ...haloShadowFields.haloShadowColor, label: "Glow on Page", initial: "#f28cb4" },
    haloShadowOpacity: { ...haloShadowFields.haloShadowOpacity, initial: 0.45 },
    haloShadowSoftness: { ...haloShadowFields.haloShadowSoftness, initial: 60 },
    haloShadowY: { ...haloShadowFields.haloShadowY, initial: 0 },
    effectBlur: glassField("Softness", "Overall Blur (px)", 0, range(0, 9, 0.1)),
    ...hoverControls,
    hoverBloom: { ...hoverControls.hoverBloom, initial: true },
    hoverBloomBoost: { ...hoverControls.hoverBloomBoost, initial: 2.5 },
    hoverBloomRadius: { ...hoverControls.hoverBloomRadius, initial: 260, max: 700 },
    hoverBloomFalloff: { ...hoverControls.hoverBloomFalloff, initial: 0.95 },
    hoverBloomFade: { ...hoverControls.hoverBloomFade, initial: 0.45 },
    hoverBloomSpill: glassField("Hover Bloom", "Bloom Outside Mesh", 1.2, range(0, 4)),
    hoverBloomWidth: glassField("Hover Bloom", "Bloom Radius on Hover", 0.7, unit),
};
// The frosted finish from the reference screenshot (lights, highlights, matte, bloom as shown there).
const powderPhoto = {
    tintColor: "#ffa62e", tintDensity: 2, wallThickness: 0.3, ior: 1.81, refractionDepth: 3, dispersion: 0.51,
    blur: 6.5, seeThrough: 0.38, frostBlur: 5.7, frostSplit: 1.55, transmission: 1.37, reflectionStrength: 2.39,
    iridescence: 0, filmThickness: 0.78,
    glowColor: "#ffe066", glowHalftone: "#ff8c5e", halftoneSpread: 2.5, halftoneMix: 0.85, glowDensity: 0.98,
    glowContrast: 3.6, glowIntensity: 0.5, glowSoftness: 0.6,
    rimColor: "#f0589c", rimPower: 2.2, rimIntensity: 1.6, causticColor: "#fff2b0", causticFocus: 9, causticIntensity: 2.54,
    bloomStrength: 0.08, bloomRadius: 0.17, bloomThreshold: 0.6,
    keyIntensity: 0, keyAzimuth: -86, keyElevation: 51, keySize: 0.64, keySoftness: 0.65,
    backIntensity: 0, backAzimuth: 150, backElevation: 62, backSize: 0.42, backSoftness: 0.8,
    streakColor: "#ffffff", streakIntensity: 1.04, streakWidth: 0.005, streakLength: 0.63, streakAngle: -94,
    sparkle: 2, sparkleSize: 0.005, ambientIntensity: 0,
    roughness: 0.55, sheen: 0.59, edgeSheen: 0.59, reliefAmount: 0.85,
};
const flowField = (label, initial, limits) => glassField("Color Flow at Rest", label, initial, limits);
const powderPearlFields = {
    ...withInitial(powderControls, powderPhoto),
    flowAmount: flowField("Amount", 0, unit),
    flowRose: flowField("Rose", "#e481a1"),
    flowYellow: flowField("Yellow", "#f4d866"),
    flowAmber: flowField("Orange Shadow", "#ce6b3d"),
    flowShadows: flowField("Shadow Depth", 0.65, unit),
    flowSheen: flowField("Soft Highlight", 0.3, unit),
    flowRadiance: flowField("Inner Light", 0, range(0, 1.5)),
    flowPolish: flowField("Studio Reflection", 0, range(0, 1.5)),
    flowStripWidth: flowField("Studio Reflection Width", 0.22, range(0.06, 0.65)),
    flowWidth: flowField("Blend Width", 0.55, range(0.15, 1)),
    flowBend: flowField("Bend Around Tube", 0.7, range(0, 2)),
    flowArcs: flowField("Color Waves", 1, range(1, 2, 1)),
    flowPhase: flowField("Rotation (°)", 0, angle),
    flowSpeed: flowField("Drift (°/s)", 0, range(-12, 12, 0.1)),
};
const powderRoseFields = withInitial({
    ...powderControls,
    cursorGasShadow: glassField("Cursor Gas", "Distort Shadow", false),
}, {
    ...powderPhoto,
    tintColor: "#ff9a78", glowColor: "#ffc07a", glowHalftone: "#ff7a8c", rimColor: "#e8488f", rimIntensity: 1.8,
    causticColor: "#ffe4d0", lineColor: "#ff6f7a", metalSky: "#f6d6d6", metalMid: "#e09a92", metalGround: "#7a4248",
    metalBlushColor: "#e687ac", metalBlush: 0.55, haloShadowColor: "#f27fb0", haloShadowOpacity: 0.38,
});
const powderScaleFields = withInitial({
    relativeEffects: glassField("Effect Scale", "Relative to Hero", false),
    ...powderRoseFields,
}, finalRoseSettings);
const powderChampagneFields = withInitial(powderControls, {
    ...powderPhoto,
    tintColor: "#ffc85a", glowColor: "#fff07a", glowHalftone: "#ffa060", rimColor: "#f07aa8", rimIntensity: 1.1,
    causticColor: "#fff8d0", lineColor: "#e8962a", metalSky: "#f8e6c6", metalMid: "#efbd84", metalGround: "#80582f",
    metalBlush: 0.25, metalSoftness: 0.2, horizon: 1, horizonWidth: 0.05, haloShadowColor: "#f5a0b8", haloShadowOpacity: 0.25,
});
const powderGradientFields = withInitial({
    ...powderPearlFields,
    gradientStops: {
        ...glassField("Gradient Map", "Color Stops", null),
        validate: value => value === null || validGradientStops(value),
    },
    gradientStyle: {
        ...glassField("Gradient Map", "Style", "prism"),
        options: { "Frosted Prism": "prism", "Pigment Powder": "powder", "Liquid Opal": "opal" },
    },
    gradientAccent: glassField("Gradient Map", "Accent Color", "#6571ed"),
    gradientViolet: glassField("Gradient Map", "Violet", "#a465de"),
    gradientAccentAmount: glassField("Gradient Map", "Accent Strength", 0.77, unit),
    flowYellow: glassField("Gradient Map", "Yellow", "#ffd126"),
    flowAmber: glassField("Gradient Map", "Orange", "#ef822b"),
    flowRose: glassField("Gradient Map", "Pink", "#f76aa8"),
    flowSpeed: glassField("Gradient Map", "Flow Speed (°/s)", 3.4, range(-30, 30, 0.1)),
    flowPhase: glassField("Gradient Map", "Rotation (°)", 0, angle),
    flowWidth: flowField("Cross-Tube Spread", 0.55, range(0.15, 1)),
    hoverBloomOnSurface: glassField("Hover Bloom", "On Surface", 0.24, unit),
    gradientNoiseAmount: glassField("Noise", "Powder Color Noise", 0.49, range(0, 1.2)),
    gradientNoiseScale: glassField("Noise", "Powder Noise Scale", 2.4, range(0.5, 7)),
    gradientGrainAmount: glassField("Noise", "Grain Amount", 0, range(0, 1)),
    gradientGrainSize: glassField("Noise", "Grain Size", 0.24, range(0.08, 0.68)),
}, frostedPrism);

const extraMaterialFields = {
    liquid: liquidMaterialFields, ...referenceFields, glass: glassMaterialFields, painted: paintedMaterialFields,
    frosted: frostedMaterialFields, field: fieldMaterialFields, force: forceMaterialFields, spirit: spiritMaterialFields,
    forceSoft: forceMaterialFields,
    powderPearl: powderPearlFields, powderRose: powderRoseFields, powderChampagne: powderChampagneFields,
    powderGradient: powderGradientFields, powderScale: powderScaleFields,
};

export function isReferencePreset(preset) {
    return Object.hasOwn(referenceFields, preset);
}

// Presets whose look is tuned against a dark studio backdrop in the debug preview.
export function prefersDarkPreview(preset) {
    return isReferencePreset(preset);
}

export function controlsForMaterial(preset) {
    return Object.hasOwn(extraMaterialFields, preset) ? extraMaterialFields[preset] : materialFields;
}

const cameraViewFields = {
    cameraX: { label: "X", initial: 0, min: -150, max: 150, step: 0.1 },
    cameraHeight: { label: "Y (Distance)", initial: 100, min: 10, max: 300, step: 1 },
    cameraZ: { label: "Z", initial: 0, min: -150, max: 150, step: 0.1 },
    targetX: { label: "X", initial: 0, min: -150, max: 150, step: 0.1 },
    targetY: { label: "Y", initial: 0, min: -150, max: 300, step: 0.1 },
    targetZ: { label: "Z", initial: 0, min: -150, max: 150, step: 0.1 },
    cameraRoll: { label: "Roll (°)", initial: 0, min: -180, max: 180, step: 0.5 },
    nearClip: { label: "Near", initial: 1, min: 0.05, max: 50, step: 0.05 },
    farClip: { label: "Far", initial: 10000, min: 200, max: 20000, step: 10 },
    parallaxStrength: { label: "Pointer Parallax", initial: 2, min: 0, max: 20, step: 0.1 },
    parallaxSmoothing: { label: "Parallax Smoothing", initial: 3, min: 0.1, max: 20, step: 0.1 },
};

export const fields = {
    material: {
        preset: { label: "Material", initial: "soft", options: materialOptions },
        scrollMetals: { label: "Scroll Metals", initial: false },
        scrollMetalDuration: { label: "Duration (s)", initial: 2.2, min: 0.3, max: 6, step: 0.05 },
        scrollMetalEasing: {
            label: "Easing",
            initial: "easeInOut",
            options: { Linear: "linear", "Ease In": "easeIn", "Ease Out": "easeOut", "Ease In Out": "easeInOut" },
        },
    },
    clientsLook: {
        haloDistance: { label: "Halo Distance (%)", initial: 100, min: 48, max: 165, step: 1 },
        enabled: { label: "Use Separate Force Lines", initial: false },
    },
    projects: {
        titleScale: { label: "Scale", initial: 1, min: 0.5, max: 1.5, step: 0.01 },
        engravingAlong: { label: "Along Ring (°)", initial: 0, min: -180, max: 180, step: 0.5 },
        engravingAround: { label: "Around Tube (°)", initial: 14, min: -180, max: 180, step: 0.5 },
        engravingSize: { label: "Size", initial: 1, min: 0.5, max: 2, step: 0.01 },
        engravingSelectedColor: { label: "Selected Color", initial: "#ffffff" },
        engravingWorksColor: { label: "Works Color", initial: "#ffffff" },
        engravingBurnStart: { label: "Burn Start (px)", initial: -360, min: -1600, max: 1600, step: 1 },
        engravingBurnPixels: { label: "Burn Length (px)", initial: 330, min: 20, max: 1600, step: 1 },
        engravingBurnDirection: {
            label: "Burn Direction", initial: "right",
            options: { "Left to Right": "right", "Right to Left": "left", "Top to Bottom": "down", "Bottom to Top": "up" },
        },
        titleFade: { label: "Title Fade (s)", initial: 0.45, min: 0, max: 3, step: 0.05 },
        movePixels: { label: "Move Distance (px)", initial: 200, min: 20, max: 1600, step: 1 },
        moveEasing: {
            label: "Move Easing",
            initial: "smootherStep",
            options: { Linear: "linear", "Ease In": "easeIn", "Ease Out": "easeOut",
                "Ease In Out": "easeInOut", "Smoother Step": "smootherStep" },
        },
        lens: { label: "Lens", initial: 16, min: 12, max: 200, step: 1 },
        haloScale: { label: "Size", initial: 1, min: 0.5, max: 2, step: 0.01 },
        haloX: { label: "Horizontal", initial: 0, min: -30, max: 30, step: 0.1 },
        haloDepth: { label: "Depth", initial: 85, min: 30, max: 98, step: 0.1 },
        haloScreenY: { label: "Vertical", initial: 10, min: -30, max: 45, step: 0.1 },
        haloAngle: { label: "Tilt (°)", initial: 18 / Math.PI, min: -65, max: 65, step: 0.1 },
        cardsX: { label: "Horizontal", initial: 0, min: -30, max: 30, step: 0.1 },
        cardsY: { label: "Vertical", initial: 1.45, min: -12, max: 16, step: 0.1 },
        cardsDepth: { label: "Radial Offset", initial: 0, min: -15, max: 15, step: 0.1 },
        cardHeight: { label: "Height", initial: 14.1, min: 2, max: 22, step: 0.1 },
        cardWidth: { label: "Width (%)", initial: 96, min: 25, max: 98, step: 1 },
        hoverScale: { label: "Hover Scale", initial: 1.13, min: 1, max: 1.6, step: 0.01 },
        enterEnd: { label: "Entry Scroll (screens)", initial: 1.28, min: 0.7, max: 2.5, step: 0.01 },
    },
    projectsCamera: {
        enabled: { label: "Separate Camera", initial: false },
        ...cameraViewFields,
    },
    // Site loop (LoopScene.js): eased snaps to the footer and to the looped first screen,
    // and the hero words flying into the header.
    loop: {
        footerEnabled: { label: "Snap To Footer", initial: true },
        footerEasing: { label: "Easing", initial: "quartInOut", options: loopEasingOptions },
        footerDuration: { label: "Duration (s)", initial: 1.2, min: 0.1, max: 4, step: 0.05 },
        footerCapture: { label: "Scroll Given (screens)", initial: 0.4, min: 0.05, max: 1.5, step: 0.01 },
        footerHold: { label: "Hold (s)", initial: 0.6, min: 0, max: 4, step: 0.05 },
        firstEnabled: { label: "Snap To First Screen", initial: true },
        firstEasing: { label: "Easing", initial: "quartInOut", options: loopEasingOptions },
        firstDuration: { label: "Duration (s)", initial: 1.4, min: 0.1, max: 4, step: 0.05 },
        firstCapture: { label: "Scroll Given (screens)", initial: 0.5, min: 0.05, max: 1.5, step: 0.01 },
        firstHold: { label: "Hold (s)", initial: 0.5, min: 0, max: 4, step: 0.05 },
        awardsEnabled: { label: "Snap Title → Names", initial: true },
        awardsEasing: { label: "Easing", initial: "cubicInOut", options: loopEasingOptions },
        awardsDuration: { label: "Duration (s)", initial: 1.1, min: 0.1, max: 4, step: 0.05 },
        awardsCapture: { label: "Scroll Given (screens)", initial: 0.15, min: 0.02, max: 1, step: 0.01 },
        awardsHold: { label: "Hold (s)", initial: 0.4, min: 0, max: 4, step: 0.05 },
        logoEasing: { label: "Easing", initial: "cubicInOut", options: loopEasingOptions },
        logoTrigger: { label: "Starts After (px)", initial: 24, min: 1, max: 400, step: 1 },
        logoDuration: { label: "Duration (s)", initial: 0.9, min: 0.2, max: 3, step: 0.05 },
        logoTaglineLag: { label: "Design Collective Slower By", initial: 0.25, min: 0, max: 1, step: 0.01 },
    },
    // Awards drum: "Awards & Recognitions" and the award names roll over one cylinder.
    awards: {
        // Camera: where the drum sits, how convex it is and how the lens treats the near lines.
        drumY: { label: "Center (% of screen)", initial: 40, min: 10, max: 80, step: 0.5 },
        radius: { label: "Convexity · Radius (rem)", initial: 30, min: 8, max: 80, step: 0.5 },
        perspective: { label: "Lens Distance (rem)", initial: 160, min: 30, max: 600, step: 1 },
        lensBulge: { label: "Lens Bulge (near = wider)", initial: 0, min: -0.5, max: 1, step: 0.01 },
        edgeFade: { label: "Edge Fade", initial: 0.35, min: 0, max: 1, step: 0.01 },
        // Type.
        titleSize: { label: "Title Size (rem)", initial: 12, min: 4, max: 20, step: 0.1 },
        titlePitch: { label: "Title Line Spacing (em)", initial: 0.76, min: 0.5, max: 1.5, step: 0.01 },
        titleTracking: { label: "Title Letter Spacing (em)", initial: -0.04, min: -0.12, max: 0.1, step: 0.005 },
        titleOffset: { label: "Title Hold Lift (rem)", initial: 2.5, min: -30, max: 30, step: 0.5 },
        nameSize: { label: "Names Size (rem)", initial: 8.1, min: 2, max: 14, step: 0.1 },
        namePitch: { label: "Names Line Spacing (em)", initial: 1.01, min: 0.7, max: 2, step: 0.01 },
        nameTracking: { label: "Names Letter Spacing (em)", initial: -0.04, min: -0.12, max: 0.1, step: 0.005 },
        gap: { label: "Title → Names Gap (rem)", initial: 37.5, min: 0, max: 80, step: 0.5 },
        color: { label: "Text Color", initial: "#000000" },
        // Gradient in the background colour that the words come out of.
        fadeMatchPage: { label: "Use Page Background", initial: true },
        fadeColor: { label: "Gradient Color", initial: "#f3f2f1" },
        fadeTop: { label: "Top Solid Until (%)", initial: 0, min: 0, max: 50, step: 0.5 },
        fadeTopLength: { label: "Top Fade Length (%)", initial: 7, min: 0, max: 40, step: 0.5 },
        fadeBottom: { label: "Bottom Fade Start (%)", initial: 55.5, min: 20, max: 100, step: 0.5 },
        fadeBottomLength: { label: "Bottom Fade Length (%)", initial: 16, min: 0, max: 50, step: 0.5 },
        // Whole wreath on top of both states below: size, spread between the branches, place on screen.
        wreathSize: { label: "Size (×)", initial: 0.85, min: 0.3, max: 2.5, step: 0.01 },
        wreathSpacing: { label: "Spacing Between (rem)", initial: 0.2, min: -40, max: 60, step: 0.1 },
        wreathShiftX: { label: "Horizontal (rem)", initial: -1.3, min: -60, max: 60, step: 0.1 },
        wreathShiftY: { label: "Vertical (%)", initial: 0, min: -50, max: 50, step: 0.1 },
        // The note under the title hides by lines when the title rolls away.
        noteHideOffset: { label: "Hide After Title Leaves (screens)", initial: 0, min: -1, max: 2, step: 0.01 },
        noteDuration: { label: "Line Duration (s)", initial: 0.7, min: 0.1, max: 3, step: 0.05 },
        noteStagger: { label: "Line Stagger (s)", initial: 0.08, min: 0, max: 1, step: 0.01 },
        // Wreath branches: small under the halo with the title, large and tilted with the names (Figma).
        branchSmallX: { label: "Small · From Center (rem)", initial: 12.4, min: 0, max: 60, step: 0.1 },
        branchSmallY: { label: "Small · Vertical (%)", initial: 64.9, min: 20, max: 100, step: 0.1 },
        branchSmallScale: { label: "Small · Size", initial: 0.38, min: 0.1, max: 1.5, step: 0.01 },
        branchSmallAngle: { label: "Small · Angle (°)", initial: 0, min: -90, max: 90, step: 0.1 },
        branchX: { label: "Large · From Center (rem)", initial: 29.9, min: 0, max: 80, step: 0.1 },
        branchY: { label: "Large · Vertical (%)", initial: 57.5, min: 20, max: 100, step: 0.1 },
        branchScale: { label: "Large · Size", initial: 1, min: 0.1, max: 2, step: 0.01 },
        branchAngle: { label: "Large · Angle (°)", initial: 20.2, min: -90, max: 90, step: 0.1 },
        titleIn: { label: "Title In Start (screens)", initial: 0.05, min: -1, max: 2, step: 0.01 },
        titleHold: { label: "Title In End (screens)", initial: 0.7, min: 0, max: 3, step: 0.01 },
        rollStart: { label: "Roll Start (screens)", initial: 1.75, min: 0.2, max: 4, step: 0.01 },
        transitionLength: { label: "Title → Names + Wreath (screens)", initial: 0.6, min: 0.1, max: 2.5, step: 0.01 },
        namesLift: { label: "First Name Lift at Rest (rem)", initial: -1.5, min: -40, max: 60, step: 0.5 },
        rollEnd: { label: "Roll End (screens)", initial: 3.15, min: 0.5, max: 4.6, step: 0.01 },
        rollEasing: {
            label: "Roll Easing",
            initial: "easeInOut",
            options: { Linear: "linear", "Ease In": "easeIn", "Ease Out": "easeOut", "Ease In Out": "easeInOut" },
        },
    },
    geometry: {
        haloScale: { label: "Halo Scale", initial: 1, min: 0.5, max: 2, step: 0.01 },
        radius: { label: "Ring Radius", initial: 24, min: 1, max: 80, step: 0.1 },
        tube: { label: "Tube Radius", initial: 4.1, min: 0.1, max: 25, step: 0.05 },
        radialSegments: { label: "Tube Segments", initial: 64, min: 3, max: 128, step: 1 },
        tubularSegments: { label: "Ring Segments", initial: 100, min: 3, max: 256, step: 1 },
        relief: { label: "Profile", initial: "dent", options: { Dent: "dent", Embossed: "embossed" } },
        reliefScale: { label: "Strength", initial: 4, min: 0, max: 20, step: 0.1 },
        reliefBevel: { label: "Bevel", initial: 4, min: 0, max: 40, step: 1 },
        reliefSoftness: { label: "Softness", initial: 2, min: 0.5, max: 6, step: 0.1 },
        reliefCenter: { label: "Center", initial: 0.75, min: 0, max: 1, step: 0.005 },
        reliefBand: { label: "Band Width", initial: 0.3333, min: 0.05, max: 1, step: 0.005 },
    },
    environment: {
        background: { label: "Background", initial: "#161411" },
        splitBackground: { label: "Split Background", initial: false },
        heroBackground: { label: "Hero BG", initial: "#ffffff" },
        pageBackground: { label: "Rest of Page BG", initial: "#000000" },
    },
    footer: {
        background: { label: "Footer BG", initial: "#b3b3b3" },
    },
    camera: {
        lens: { label: "Lens", initial: 67, min: 12, max: 200, step: 1 },
        autoFrame: { label: "Frame to Layout", initial: true },
        ...cameraViewFields,
        maxPixelRatio: { label: "Max Pixel Ratio", initial: 2, min: 0.5, max: 3, step: 0.25 },
        heroAngle: { label: "Hero View Angle", initial: 22.5, min: 0, max: 90, step: 0.5 },
    },
    lighting: {
        sunX: { label: "Sun Position", initial: 0.52, min: 0, max: 1, step: 0.01 },
        beams: { label: "Light Rays", initial: 1, min: 0, max: 3, step: 0.05 },
        back: { label: "Backlight", initial: 0.6, min: 0, max: 1, step: 0.01 },
        shadow: { label: "Cloud Shadows", initial: 0.4, min: 0, max: 1, step: 0.01 },
        glow: { label: "Sun Glow", initial: true },
    },
};

const defaultsFor = (controls) => Object.fromEntries(
    Object.entries(controls).map(([key, { initial }]) => [key, initial]),
);
const extraMaterialDefaults = () => Object.fromEntries(
    Object.entries(extraMaterialFields).map(([preset, controls]) => [preset, defaultsFor(controls)]),
);

export function createAppearance() {
    const appearance = Object.fromEntries(Object.entries(fields).map(([group, controls]) => [group, defaultsFor(controls)]));
    appearance.materials = Object.fromEntries(Object.entries(materialOverrides).map(([preset, overrides]) => [
        preset, { ...defaultsFor(materialFields), ...overrides },
    ]));
    Object.assign(appearance.materials, extraMaterialDefaults());
    appearance.clientsForce = { ...appearance.materials.force };
    appearance.scrollLooks = validateScrollLooks();
    return appearance;
}

function validateControls(input, controls, group, partial = false) {
    const values = {};
    for (const [key, { initial, min, max, options, step, validate }] of Object.entries(controls)) {
        const value = input?.[key];
        if (partial && value === undefined) continue;
        const type = typeof initial;
        let valid;
        if (validate) valid = validate(value);
        else if (options) valid = Object.values(options).includes(value);
        else if (type === "number") {
            valid = Number.isFinite(value) && value >= min && value <= max;
            if (step === 1 && key.endsWith("Segments")) valid &&= Number.isInteger(value);
        } else if (type === "boolean") valid = typeof value === "boolean";
        else valid = typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);
        if (!valid) throw new TypeError(`Invalid setting ${group}.${key}`);
        values[key] = value;
    }
    return values;
}

export function validateMaterialSettings(preset, values) {
    const controls = controlsForMaterial(preset);
    return validateControls({ ...defaultsFor(controls), ...values }, controls, `materials.${preset}`);
}

function validateScrollLooks(input) {
    return Object.fromEntries(scrollMetalPresets.map(preset => [
        preset,
        Object.fromEntries(editableScrollMetals.map(metal => [
            metal, validateControls(input?.[preset]?.[metal], controlsForMaterial(preset),
                `scrollLooks.${preset}.${metal}`, true),
        ])),
    ]));
}

export function validateAppearance(input) {
    const appearance = Object.fromEntries(Object.entries(fields).map(([group, controls]) => {
        const values = ["material", "footer", "environment", "clientsLook", "projects", "camera", "projectsCamera", "geometry", "awards", "loop"].includes(group)
            ? { ...defaultsFor(controls), ...input?.[group] }
            : input?.[group];
        return [group, validateControls(values, controls, group)];
    }));
    if (appearance.geometry.tube >= appearance.geometry.radius) {
        throw new TypeError("Tube Radius must be smaller than Ring Radius");
    }
    appearance.materials = Object.fromEntries(Object.values(materialOptions).map((preset) => [
        preset, validateControls(input?.materials?.[preset], controlsForMaterial(preset), `materials.${preset}`),
    ]));
    appearance.clientsForce = validateControls({ ...appearance.materials.force, ...input?.clientsForce },
        forceMaterialFields, "clientsForce");
    appearance.scrollLooks = validateScrollLooks(input?.scrollLooks);
    return appearance;
}

export function migrateAppearance(input) {
    if (input?.materials) {
        // Fill presets and fields added after the file was saved without losing saved values.
        const defaults = createAppearance().materials;
        const materials = Object.fromEntries(Object.entries(defaults).map(([preset, values]) => [
            preset, { ...values, ...input.materials[preset] },
        ]));
        const savedFrosted = input.materials.frosted;
        if (!Object.hasOwn(savedFrosted ?? {}, "tintColor")) {
            // The original 10 had its own optics. Only its matte values carry over.
            const matte = Object.fromEntries(Object.keys(frostedMatteFields).map((key) => [
                key, savedFrosted?.[key] ?? defaults.frosted[key],
            ]));
            materials.frosted = { ...materials.glass, ...matte };
        }
        return validateAppearance({ ...input, materials });
    }
    if (input?.nimbus) {
        const appearance = createAppearance();
        for (const group of ["camera", "environment", "lighting"]) {
            Object.assign(appearance[group], input[group]);
        }
        Object.assign(appearance.materials.soft, input.nimbus);
        return validateAppearance(appearance);
    }
    return validateAppearance(input);
}

export async function loadAppearance() {
    const response = await fetch(settingsPath, { cache: "no-store" });
    if (!response.ok) throw new Error(`Could not load settings (HTTP ${response.status})`);
    return migrateAppearance(await response.json());
}

export function backgroundLuminance(background) {
    const linearChannel = (pair) => {
        const sRGB = Number.parseInt(pair, 16) / 255;
        return sRGB <= 0.04045 ? sRGB / 12.92 : ((sRGB + 0.055) / 1.055) ** 2.4;
    };
    const [red, green, blue] = background.slice(1).match(/../g).map(linearChannel);
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

export function pageBackground(environment) {
    return environment.splitBackground ? environment.pageBackground : environment.background;
}

function usesDarkPreview({ environment, material }, preview) {
    return !environment.splitBackground && preview.enabled && prefersDarkPreview(material.preset);
}

export function displayedBackground(appearance, preview, hero = false) {
    if (usesDarkPreview(appearance, preview)) return "#080705";
    const { environment } = appearance;
    return hero && environment.splitBackground ? environment.heroBackground : pageBackground(environment);
}

export function applyBackground(appearance, preview) {
    const background = displayedBackground(appearance, preview);
    const hero = displayedBackground(appearance, preview, true);
    document.documentElement.style.backgroundColor = background;
    document.body.style.backgroundColor = background;
    document.body.style.color = backgroundLuminance(background) < 0.179 ? "#fff" : "#000";
    document.body.style.setProperty("--nimbus-hero-bg", hero);
    document.body.style.setProperty("--nimbus-hero-ink", backgroundLuminance(hero) < 0.179 ? "#fff" : "#000");
    document.body.toggleAttribute("data-nimbus-gold-backdrop", usesDarkPreview(appearance, preview) && appearance.material.preset === "inner");
}

export function applyCamera(camera, stageSettings, restPose) {
    const { heroAngle, ...settings } = camera;
    Object.assign(stageSettings, settings);
    restPose.rotationX = heroAngle * Math.PI / 180;
}
