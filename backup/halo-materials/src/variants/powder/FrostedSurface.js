import { pow, uniform, mix, exp } from 'three/tsl'

const MIN_SHEEN_ROUGHNESS = 0.01;

function wrappedLight(normal, light) {
    const wrap = normal.dot(light).add(0.75).div(1.75).saturate();
    return wrap.mul(wrap).mul(wrap.mul(-2).add(3));
}

export default class FrostedFinish {
    constructor() {
        this.roughness = uniform(0.7);
        this.sheenExponent = uniform(1);
        this.sheen = uniform(0.15);
        this.edgeSheen = uniform(0.04);
        this.relief = uniform(0);
    }

    normal(smooth, relief) {
        return mix(smooth, relief, this.relief).normalize();
    }

    scatter(glass, normal, toEye, facing, thickness, transmittance) {
        const { keyDirection, backDirection, keyColor, backColor, panelColor, roomBrightness, tint, density } = glass;
        const key = wrappedLight(normal, keyDirection);
        const back = wrappedLight(normal, backDirection);
        const milk = exp(thickness.mul(density).negate()).oneMinus();
        const coverage = milk.mul(0.45).add(0.55).mul(this.roughness);

        const color = mix(tint, transmittance, 0.38);
        const room = roomBrightness.mul(key.mul(0.54).add(0.16));
        const diffuse = keyColor.mul(key).add(backColor.mul(back)).mul(0.25).add(room);
        const half = keyDirection.add(toEye).normalize();
        const sheen = pow(normal.dot(half).saturate(), this.sheenExponent)
            .mul(this.sheenExponent.add(2).div(8)).mul(this.sheen);
        const edge = pow(facing.oneMinus(), 3).mul(this.edgeSheen);
        return {
            coverage,
            color: color.mul(diffuse).mul(coverage).add(panelColor.add(keyColor).mul(sheen.add(edge))),
        };
    }

    refresh(settings) {
        this.roughness.value = settings.roughness;
        this.sheenExponent.value = Math.max(1, 2 / Math.max(MIN_SHEEN_ROUGHNESS, settings.roughness) ** 4 - 2);
        this.sheen.value = settings.sheen;
        this.edgeSheen.value = settings.edgeSheen;
        this.relief.value = settings.reliefAmount;
    }
}
