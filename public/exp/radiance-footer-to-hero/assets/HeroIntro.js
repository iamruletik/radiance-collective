// The first screen uses the same reveal for page load and for the footer loop.
// Its masked copy can be scrubbed, then the live hero can continue from that frame.
export default class HeroIntro {
    constructor(hero, { preloader, settings, revealEase, instantIntro = false }) {
        this.preloader = preloader;
        this.instantIntro = instantIntro;
        const { rise, blur, duration, stagger, cascade } = settings.reveal;
        const easing = `cubic-bezier(${revealEase.join(", ")})`;
        const timings = { duration: duration * 1000, easing, fill: "both" };
        const animationFor = (element, keyframes, delay) => {
            const effect = new KeyframeEffect(element, keyframes, { ...timings, delay: delay * 1000 });
            const animation = new Animation(effect, document.timeline);
            animation.onfinish = () => animation.cancel();
            return animation;
        };

        this.animations = [...hero.querySelectorAll("[data-reveal]")].flatMap((group, index) => {
            const start = index * cascade;
            const lines = [...group.querySelectorAll("[data-line]")].map((element, lineIndex) => {
                let line = element.querySelector(":scope > .reveal-line");
                if (!line) {
                    line = document.createElement("span");
                    line.className = "reveal-line";
                    line.append(...element.childNodes);
                    element.append(line);
                }
                return animationFor(line, { transform: [`translateY(${rise}%)`, "translateY(0%)"] },
                    start + lineIndex * stagger);
            });
            group.classList.add("reveal-ready");
            return [...lines, animationFor(group, { filter: [`blur(${blur}px)`, "blur(0px)"] }, start)];
        });
        if (!instantIntro) this.seek(0);
    }

    async setup() {
        if (this.instantIntro) return;
        await this.preloader.revealing;
        if (!this.destroyed) this.playFrom();
    }

    seek(elapsed = 0) {
        for (const animation of this.animations) {
            if (animation.currentTime !== elapsed) animation.currentTime = elapsed;
        }
    }

    playFrom(elapsed = 0) {
        for (const animation of this.animations) {
            animation.cancel();
            if (elapsed >= animation.effect.getComputedTiming().endTime) continue;
            animation.currentTime = elapsed;
            animation.play();
        }
    }

    destroy() {
        this.destroyed = true;
        for (const animation of this.animations) animation.cancel();
    }
}
