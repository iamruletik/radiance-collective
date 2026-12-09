// Material 15, preset 2 as tuned in the debug panel. Its hover controls match the material defaults.
const presetTwo = {
    tintColor: "#a56003", tintDensity: 1.87, ior: 1.11, refractionDepth: 6.1,
    blur: 13.5, seeThrough: 0.37, frostBlur: 15.2, frostSplit: 4.7, transmission: 0.59,
    iridescence: 0.26, filmThickness: 0.82, glowColor: "#d3b53d", glowHalftone: "#ff6e00",
    halftoneSpread: 3.6, halftoneMix: 0.6, glowDensity: 1.83, glowContrast: 3.7,
    glowIntensity: 1.3, glowSoftness: 0, rimColor: "#c52074", rimPower: 1.8, rimIntensity: 2,
    causticColor: "#972cab", causticFocus: 8.8, bloomStrength: 0, bloomRadius: 0.36,
    bloomThreshold: 0.17, roomBrightness: 0.74, panelSoftness: 0.25,
    studioYaw: -180, keyIntensity: 0.78, keySize: 0.43, keySoftness: 0.78,
    backAzimuth: 117, backSize: 0.31, backSoftness: 0.86, bloomSoftKnee: 0.001,
    lightBackgroundContrast: 0.72, haloShadowColor: "#ffb900", haloShadowOpacity: 0.14,
    haloShadowSoftness: 26,
};

const luminousGlass = {
    ...presetTwo,
    // Broad light through the glass, with no separate pin lights.
    tintColor: "#ffb439", tintDensity: 0.96, wallThickness: 0.43, ior: 1.31,
    transmission: 0.81, glowIntensity: 1.42, glowDensity: 1.64, glowContrast: 4.55,
    glowSoftness: 0.84, glowColor: "#ffe363", glowHalftone: "#ff9846",
    rimColor: "#ef5793", rimIntensity: 0.36, rimPower: 3.25, causticColor: "#ffe19c",
    causticIntensity: 1.35, causticFocus: 2.6, roughness: 0.43,
    reflectionStrength: 0.96, lightBackgroundContrast: 0.20, roomBrightness: 0.92,
    keyAzimuth: 32, keyElevation: 47, keySize: 0.56, keyIntensity: 1.55,
    sparkle: 0, streakIntensity: 0.10, streakWidth: 0.13, bloomStrength: 0.07,
    haloShadowColor: "#e89153", haloShadowOpacity: 0.11, haloShadowSoftness: 24,
};

export const powderPearlPresets = {
    "6 · Peach Satin": {
        ...luminousGlass,
        flowAmount: 0.77, flowRose: "#fa599a", flowYellow: "#ffdc39", flowAmber: "#e46b2e",
        flowShadows: 0.67, flowSheen: 0.34, flowRadiance: 0.51, flowPolish: 0.37, flowStripWidth: 0.24,
        flowWidth: 0.60, flowBend: 0.78, flowPhase: 22, flowSpeed: 1.2,
    },
    "7 · Rose Veil": {
        ...luminousGlass,
        tintColor: "#ff9383", tintDensity: 0.61, transmission: 1.08, glowIntensity: 1.15,
        glowColor: "#ffdb8d", glowHalftone: "#ff567f", rimColor: "#f56ca9",
        rimIntensity: 0.48, roughness: 0.50, reflectionStrength: 0.83,
        causticColor: "#ffaf92", causticIntensity: 1.10,
        flowAmount: 0.68, flowRose: "#f32183", flowYellow: "#ffd35e", flowAmber: "#d77748",
        flowShadows: 0.53, flowSheen: 0.31, flowRadiance: 0.58, flowPolish: 0.31, flowStripWidth: 0.30,
        flowWidth: 0.80, flowBend: 0.45, flowPhase: -60, flowSpeed: -0.9,
        haloShadowColor: "#e98f81", haloShadowOpacity: 0.08, haloShadowSoftness: 28,
    },
    "8 · Lemon Silk": {
        ...luminousGlass,
        tintColor: "#ffdd41", tintDensity: 0.76, transmission: 0.93, glowIntensity: 1.66,
        glowColor: "#fff171", glowHalftone: "#ffb94c", causticColor: "#fff0a3", rimColor: "#fd759e",
        flowAmount: 0.83, flowRose: "#f65e9d", flowYellow: "#ffdd1b", flowAmber: "#e68022",
        flowShadows: 0.61, flowSheen: 0.32, flowRadiance: 0.67, flowPolish: 0.46, flowStripWidth: 0.25,
        flowWidth: 0.49, flowBend: 0.63, flowPhase: 110, flowSpeed: 0.8,
    },
    "9 · Amber Fold": {
        ...luminousGlass,
        tintColor: "#ff9625", tintDensity: 1.24, wallThickness: 0.52, transmission: 0.69,
        glowIntensity: 1.68, reflectionStrength: 1.07, roughness: 0.38, causticColor: "#ffb66e",
        rimColor: "#f45191", rimIntensity: 0.37,
        flowAmount: 0.81, flowRose: "#e93d87", flowYellow: "#ffc925", flowAmber: "#ce531c",
        flowShadows: 0.85, flowSheen: 0.25, flowRadiance: 0.60, flowPolish: 0.50, flowStripWidth: 0.17,
        flowWidth: 0.69, flowBend: 1.48, flowArcs: 2, flowPhase: -12, flowSpeed: -1.4,
        haloShadowOpacity: 0.13,
    },
    "10 · Tangerine Opal": {
        ...luminousGlass,
        tintColor: "#ff9120", tintDensity: 1.02, wallThickness: 0.55, transmission: 0.73,
        glowColor: "#ffad22", glowHalftone: "#ff6517", glowIntensity: 1.74,
        causticColor: "#ffbe32", causticIntensity: 1.95, roughness: 0.48,
        keyAzimuth: -29, keyElevation: 61, keySize: 0.78, bloomStrength: 0.09,
        flowAmount: 0.68, flowRose: "#fa4f81", flowYellow: "#ffc62a", flowAmber: "#d85a16",
        flowShadows: 0.84, flowSheen: 0.29, flowRadiance: 0.54, flowPolish: 0.31, flowStripWidth: 0.35,
        flowWidth: 0.61, flowBend: 1.32, flowPhase: -108, flowSpeed: 1.9,
        haloShadowColor: "#ec8737", haloShadowOpacity: 0.13,
    },
    "11 · Coral Lacquer": {
        ...luminousGlass,
        tintColor: "#ff926e", tintDensity: 0.92, wallThickness: 0.40, transmission: 0.82,
        glowColor: "#ffe785", glowHalftone: "#ff5e7b", glowIntensity: 1.28, ior: 1.38,
        rimColor: "#ed3e88", rimIntensity: 0.44, roughness: 0.31, reflectionStrength: 1.25,
        keyAzimuth: 52, keyElevation: 53, keySize: 0.42,
        flowAmount: 0.82, flowRose: "#fb3d8b", flowYellow: "#ffe04c", flowAmber: "#e47846",
        flowShadows: 0.66, flowSheen: 0.22, flowRadiance: 0.53, flowPolish: 0.68, flowStripWidth: 0.12,
        flowWidth: 0.46, flowBend: 1.06, flowPhase: 151, flowSpeed: -1.25,
    },
};

export const frostedPrism = {
    ...powderPearlPresets["11 · Coral Lacquer"],
    gradientStyle: "prism", gradientViolet: "#a055d9", gradientAccent: "#4e63e4", gradientAccentAmount: 0.89,
    tintColor: "#ffc640", glowColor: "#ffdd60", glowHalftone: "#f79164",
    glowIntensity: 0.86, roughness: 0.49, reflectionStrength: 1.12, transmission: 0.78,
    flowRose: "#fb609f", flowYellow: "#ffdc28", flowAmber: "#ef8127",
    flowAmount: 0.96, flowShadows: 0.78, flowSheen: 0.26, flowRadiance: 0.47,
    flowPolish: 0.36, flowStripWidth: 0.23, flowWidth: 0.66, flowBend: 0.69,
    flowPhase: -8, flowSpeed: 3.4, gradientGrainAmount: 0.04,
    bloomStrength: 0.04, lightBackgroundContrast: 0.29,
};

// Material 16, saved preset 3, with lower film iridescence and its shadow linked to Cursor Gas.
export const powderRosePresets = {
    "4 · Soft Reflections": {
        tintColor: "#ffbf14", wallThickness: 0.68, refractionDepth: 12.15, dispersion: 0.49,
        blur: 23, seeThrough: 0, frostBlur: 12.6, iridescence: 0.24, filmThickness: 0.07,
        glowColor: "#f3a560", glowHalftone: "#ff9900", halftoneSpread: 3.95, halftoneMix: 0.91,
        glowDensity: 2.61, glowSoftness: 0.63, rimColor: "#ff8300", rimPower: 1.5,
        causticColor: "#2d2d2d", causticFocus: 10.9, causticIntensity: 1.83,
        bloomStrength: 0, bloomRadius: 0.47, bloomThreshold: 0.57,
        roomBrightness: 0.09, keyColor: "#ffffff", backIntensity: 1.04,
        streakIntensity: 0, streakLength: 0.05, streakAngle: -180,
        ambientTop: "#ffffff", ambientBottom: "#ffffff",
        roughness: 0.52, sheen: 0.46, edgeSheen: 1.15, reliefAmount: 0.45,
        metalAmount: 0.32, hoverMetalRadius: 138, hoverMetalSoftness: 0.39,
        metalGround: "#cf9097", metalSpecular: 0.7, horizon: 0, horizonWidth: 0.01,
        metalBrightness: 0.6, lineColor: "#848484", coreColor: "#f0efeb", bands: 2,
        lineBase: 0.08, lightBackgroundContrast: 0.3,
        haloShadowColor: "#e79809", haloShadowOpacity: 0.97, haloShadowSoftness: 1,
        cursorGas: true, cursorGasRadius: 92, cursorGasPush: 20, cursorGasTurbulence: 0.5,
        cursorGasSpeed: 1.15, cursorGasFade: 1.5, cursorGasShadow: true,
    },
};

// Material 16 · preset 5, captured as the starting look for both scaling modes.
export const finalRoseSettings = {
    ...powderRosePresets["4 · Soft Reflections"],
    panelIntensity: 0.52, panelSoftness: 0.23, studioYaw: -31, studioPitch: 59,
    sheen: 0.52, edgeSheen: 1.13, reliefAmount: 0.38,
};

export const powderScalePresets = {
    "01 · Final": { ...finalRoseSettings, relativeEffects: false },
    "02 · Relative to Hero": { ...finalRoseSettings, relativeEffects: true },
};

export const powderGradientPresets = {
    "01 · Frosted Prism": frostedPrism,
    "02 · Pigment Powder": {
        ...powderPearlPresets["9 · Amber Fold"],
        gradientStyle: "powder", gradientViolet: "#b463d7", gradientAccent: "#6f75dc", gradientAccentAmount: 0.79,
        gradientNoiseAmount: 0.25, gradientNoiseScale: 2.4, gradientGrainAmount: 0.40, gradientGrainSize: 0.21,
        tintColor: "#ffd146", glowColor: "#ffdd5d", glowHalftone: "#ff9253",
        glowIntensity: 0.84, roughness: 0.68, reflectionStrength: 0.65, transmission: 0.82,
        flowRose: "#fc5c91", flowYellow: "#ffd719", flowAmber: "#ef8527",
        flowAmount: 0.95, flowShadows: 0.65, flowSheen: 0.22, flowRadiance: 0.47,
        flowPolish: 0.12, flowStripWidth: 0.35, flowWidth: 0.55, flowBend: 0.69,
        flowArcs: 1, flowPhase: -47, flowSpeed: 2.8, bloomStrength: 0.03,
    },
    "03 · Liquid Opal": {
        ...powderPearlPresets["7 · Rose Veil"],
        gradientStyle: "opal", gradientViolet: "#a865e2", gradientAccent: "#52a1ef", gradientAccentAmount: 0.86,
        tintColor: "#ffce51", glowColor: "#ffdf73", glowHalftone: "#f99774",
        glowIntensity: 0.94, roughness: 0.57, transmission: 0.96,
        flowRose: "#f768bb", flowYellow: "#ffde31", flowAmber: "#f69339",
        flowAmount: 0.96, flowShadows: 0.53, flowSheen: 0.27, flowRadiance: 0.49,
        flowPolish: 0.20, flowStripWidth: 0.53, flowWidth: 0.88, flowBend: 0.93,
        flowPhase: 96, flowSpeed: -3.2, gradientGrainAmount: 0, bloomStrength: 0.045,
    },
};
