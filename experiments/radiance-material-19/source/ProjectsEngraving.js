import {
    At as Vector2, B as smoothstep, D as noise, H as step, J as uv, K as uniform,
    T as mix, U as texture, X as vec3, Y as vec2, ct as Color, m as dot, v as fract,
} from "./three.tsl-DzeAb1E3.js";

const burnDirections = { right: [1, 0], left: [-1, 0], down: [0, -1], up: [0, 1] };

export default class ProjectsEngraving {
    constructor(halo) {
        // Match the existing relief's UVs and reuse its original Selected Works artwork.
        const { texture: lettering, loaded } = halo.loadTexture("/assets/heightmap-example-DG4-w1WN.jpg");
        this.loaded = loaded;
        this.progress = uniform(0);
        this.direction = uniform(new Vector2(1, 0));
        this.along = uniform(0);
        this.around = uniform(0);
        this.size = uniform(1);
        this.selectedColor = uniform(new Color("#ffffff"));
        this.worksColor = uniform(new Color("#ffffff"));

        const { center, span, band, size } = halo.relief;
        const around = (coordinate, origin) => fract(coordinate.sub(origin).add(0.5)).sub(0.5);
        const uvX = around(uv().x, center.add(this.along)).div(span.mul(0.71).mul(this.size)).add(0.5);
        const uvY = around(uv().y, this.around.add(0.5)).div(band.mul(0.73).mul(this.size)).add(0.5);
        const point = vec2(uvX, uvY);
        const sample = offset => texture(lettering, point.add(offset.div(size))).r;
        const covers = step(0, uvX).mul(step(uvX, 1)).mul(step(0, uvY)).mul(step(uvY, 1));
        // Flat, crisp lettering (no bevel shading): the artwork's soft edge becomes a clean mask.
        const ink = smoothstep(0.3, 0.7, sample(vec2(0)));
        const tint = mix(this.selectedColor, this.worksColor, step(0.56, uvX));

        // Sweep over the lettering in its own UVs so the burn stays on the torus.
        const grain = noise(vec3(uvX.mul(22), uvY.mul(9), 17), 0.065, 0);
        const position = dot(point.sub(0.5), this.direction).add(0.5).add(grain);
        const front = this.progress.mul(1.34).sub(0.17).sub(position);
        const revealed = smoothstep(0, 0.038, front);
        const ember = smoothstep(-0.017, 0.014, front).mul(smoothstep(0.018, 0.075, front).oneMinus());
        const relief = tint.mul(ink).mul(revealed);
        const edge = halo.reveal.edgeColor.mul(ember.mul(ink).mul(0.85));
        this.color = relief.add(edge).mul(covers);
    }

    refresh(settings) {
        this.along.value = settings.engravingAlong / 360;
        this.around.value = settings.engravingAround / 360;
        this.size.value = settings.engravingSize ?? 1;
        this.selectedColor.value.set(settings.engravingSelectedColor);
        this.worksColor.value.set(settings.engravingWorksColor);
        this.direction.value.set(...burnDirections[settings.engravingBurnDirection]);
    }
}
