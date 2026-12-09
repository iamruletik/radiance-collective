import { C as max, H as step, T as mix, X as vec3, Z as vec4, w as min } from "./three.tsl-DzeAb1E3.js";

export function compositeHalo(surface, alpha, glow, shadow, haloDepth, separateShadow, backdropBloom, spill = null) {
    const colorCoverage = mix(1, step(haloDepth, 0.999999), separateShadow);
    const localGlow = glow.mul(colorCoverage);
    const glowAlpha = min(max(glow.r, max(glow.g, glow.b)), 1);
    const litAlpha = alpha.add(glowAlpha.mul(colorCoverage).mul(alpha.oneMinus()));
    const litSurface = min(surface.add(localGlow), vec3(litAlpha));

    // Only neutral light spills past the torus, and on white the shadow owns the backdrop.
    const open = litAlpha.oneMinus();
    const shadowAlpha = shadow.a.mul(open);
    const backdropLight = glowAlpha.mul(colorCoverage.oneMinus()).mul(backdropBloom)
        .mul(open).mul(shadow.a.oneMinus());
    let rgb = litSurface.add(shadow.rgb.mul(open)).add(vec3(backdropLight));
    let outAlpha = litAlpha.add(shadowAlpha).add(backdropLight);
    if (spill) {
        // Coloured hover bloom that leaves the mesh (15–17), kept off the surface where glow already lands.
        const outside = open.mul(colorCoverage.oneMinus());
        const spillAlpha = min(max(spill.r, max(spill.g, spill.b)), 1).mul(outside);
        rgb = rgb.mul(spillAlpha.oneMinus()).add(spill.mul(outside));
        outAlpha = outAlpha.add(spillAlpha.mul(outAlpha.oneMinus()));
    }
    return vec4(rgb, outAlpha);
}
