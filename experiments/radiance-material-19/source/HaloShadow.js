import {
    At as Vector2, H as step, a as If, ct as Color, i as Fn, K as uniform, Y as vec2,
    Z as vec4, screenUV,
} from "./three.tsl-DzeAb1E3.js";

// Sample the halo's silhouette independently of the HDR pixels that feed bloom.
const taps = [
    [0, 0, 0.16],
    ...[0.42, 0.93].flatMap((radius, ring) => Array.from({ length: 8 }, (_, index) => {
        const angle = (index + ring * 0.5) * Math.PI / 4;
        return [Math.cos(angle) * radius, Math.sin(angle) * radius, ring ? 0.045 : 0.06];
    })),
];

export default class HaloShadow {
    constructor(stage) {
        this.stage = stage;
        this.color = uniform(new Color());
        this.opacity = uniform(0);
        this.spread = uniform(1);
        this.offset = uniform(new Vector2());
        this.screen = uniform(new Vector2(1, 1));
    }

    refresh(settings) {
        this.color.value.set(settings.haloShadowColor ?? "#df660b");
        this.spread.value = settings.haloShadowSoftness ?? 23;
        this.offset.value.set(settings.haloShadowX ?? 0, settings.haloShadowY ?? 0);
    }

    resize() {
        const { clientWidth, clientHeight } = this.stage.canvas;
        this.screen.value.set(Math.max(clientWidth, 1), Math.max(clientHeight, 1));
    }

    layer(halo, depth) {
        return Fn(() => {
            const alpha = vec4(0).a.toVar();
            If(this.opacity.greaterThan(0), () => {
                const uv = screenUV.sub(this.offset.div(this.screen)).toVar();
                const radius = vec2(this.spread).div(this.screen).toVar();
                for (const [x, y, weight] of taps) {
                    const point = uv.add(radius.mul(vec2(x, y)));
                    const covered = step(depth.sample(point).r, 0.999999);
                    const sample = halo.sample(point).level(0).a;
                    alpha.addAssign(sample.mul(covered).mul(weight));
                }
                alpha.mulAssign(this.opacity);
            });
            return vec4(this.color.mul(alpha), alpha);
        })();
    }
}
