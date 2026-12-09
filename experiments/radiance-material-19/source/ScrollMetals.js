const colors = {
    copper: {
        metal: {
            coreColor: "#794332", edgeColor: "#e69374", baseColor: "#bf7154",
            shadeColor: "#4a2822", reflectionColor: "#ffbc9f",
        },
        liquid: {
            goldColor: "#bb6147", silverColor: "#e9a28b", shadowColor: "#462921",
            glowColor: "#ee906c", reflectionTint: "#ffd0be",
        },
        air: { lightColor: "#f3a38a", goldColor: "#bd512f" },
    },
    silver: {
        metal: {
            coreColor: "#8798ad", edgeColor: "#c2d0df", baseColor: "#aab9ca",
            shadeColor: "#3c4755", reflectionColor: "#dceaff",
        },
        liquid: {
            goldColor: "#8999ad", silverColor: "#c9d9e8", shadowColor: "#323b47",
            glowColor: "#b9d1eb", reflectionTint: "#dbeaff",
        },
        air: { lightColor: "#c1d4eb", goldColor: "#809aba" },
    },
};

export const scrollMetalPresets = Object.keys(colors.copper);
export const editableScrollMetals = ["copper", "gold"];

export function supportsScrollMetals(preset) {
    return scrollMetalPresets.includes(preset);
}

export function scrollMetalSettings(appearance, preset, metal) {
    const base = appearance.materials[preset];
    if (!metal || !supportsScrollMetals(preset)) return base;
    return {
        ...base,
        ...colors[metal]?.[preset],
        ...appearance.scrollLooks[preset]?.[metal],
    };
}
