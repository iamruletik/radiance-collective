import FooterFlip, { loadFlipSettings } from "./FooterFlip.js";
import HeroIntro from "./HeroIntro.js";

const hero = document.querySelector(".hero");
const footer = document.querySelector(".closing");
const introContext = {
    instantIntro: true,
    settings: { reveal: { rise: 150, blur: 12, duration: 1.4, stagger: 0.1, cascade: 0.15 } },
    revealEase: [0.215, 0.61, 0.355, 1],
};
// These dimensions define the projected opening only. There is no 3D render layer.
const geometry = { radius: 24, tube: 2.8, focalLength: 67, angle: Math.PI / 8 };
const flip = new FooterFlip({ hero, footer, geometry, settings: await loadFlipSettings(), introContext });
flip.setup();
flip.liveIntro = new HeroIntro(hero, introContext);
history.scrollRestoration = "manual";
scrollTo({ top: flip.footerTarget, behavior: "instant" });
flip.header.setAttribute("data-logo-docked", "");
