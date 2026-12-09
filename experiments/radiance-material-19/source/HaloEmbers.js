import {
    B as smoothstep,
    J as uv,
    K as uniform,
    T as mix,
    X as vec3,
    Y as vec2,
    Z as vec4,
    attribute,
    c as abs,
    et as NodeMaterial,
    gt as Mesh,
    ot as BufferGeometry,
    p as cos,
    v as fract,
    z as sin,
} from "./three.tsl-DzeAb1E3.js";

const TAU = Math.PI * 2;
const CHIP_COUNT = 72;
const CORNERS = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]];

function emberGeometry(Attribute) {
    const positions = [];
    const uvs = [];
    const seeds = [];
    let randomState = 43011;
    const random = () => {
        randomState = (Math.imul(randomState, 1664525) + 1013904223) >>> 0;
        return randomState / 4294967296;
    };
    for (let chip = 0; chip < CHIP_COUNT; chip++) {
        const ring = (chip + random()) * TAU / CHIP_COUNT;
        const seed = [ring, random() * TAU, random(), random()];
        for (const [x, y] of CORNERS) {
            positions.push(0, 0, 0);
            uvs.push(x, y);
            seeds.push(...seed);
        }
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Attribute(positions, 3));
    geometry.setAttribute("uv", new Attribute(uvs, 2));
    geometry.setAttribute("emberSeed", new Attribute(seeds, 4));
    return geometry;
}

// Small paper-like fragments, attached to the ring's local frame at birth.
// They peel away, turn over, cool and vanish before their next cycle.
export default class HaloEmbers {
    constructor(halo, { hot, warm, ash }, premultiplied = false) {
        this.radius = uniform(1);
        this.tube = uniform(1);
        this.startOffset = uniform(0);
        this.reach = uniform(0);
        this.density = uniform(0);
        this.size = uniform(1);
        this.phase = uniform(0);

        const seed = attribute("emberSeed", "vec4");
        const age = fract(this.phase.add(seed.z));
        const ring = seed.x.add(age.mul(sin(seed.y.mul(3)).mul(0.16)));
        const aroundTube = seed.y.add(sin(age.mul(3.5).add(seed.x)).mul(age).mul(0.49));
        const radial = vec3(cos(ring), sin(ring), 0);
        const tangent = vec3(sin(ring).negate(), cos(ring), 0);
        const axis = vec3(0, 0, 1);
        const normal = radial.mul(cos(aroundTube)).add(axis.mul(sin(aroundTube)));
        const acrossTube = axis.mul(cos(aroundTube)).sub(radial.mul(sin(aroundTube)));
        const drift = smoothstep(0, 0.84, age);
        const distance = drift.mul(this.reach).mul(seed.w.mul(0.19).add(0.81)).add(this.startOffset).add(1);
        const center = radial.mul(this.radius).add(normal.mul(this.tube.mul(distance)));
        const wind = axis.mul(this.tube.mul(this.reach).mul(age.mul(age)).mul(seed.w.sub(0.24)).mul(0.29));

        const corner = uv().mul(2).sub(1);
        const roll = age.mul(6.7).add(seed.y);
        const flakeX = corner.x.mul(cos(roll)).sub(corner.y.mul(sin(roll)));
        const flakeY = corner.x.mul(sin(roll)).add(corner.y.mul(cos(roll)));
        const turn = abs(cos(age.mul(8.5).add(seed.x))).mul(0.72).add(0.28);
        const size = this.tube.mul(this.size).mul(seed.w.mul(0.22).add(0.19))
            .mul(age.mul(-0.41).add(1));
        const corners = tangent.mul(flakeX).add(acrossTube.mul(flakeY.mul(turn).mul(0.65)))
            .add(normal.mul(corner.x.mul(corner.y).mul(0.18))).mul(size);

        const torn = sin(corner.x.mul(7.2).add(seed.x.mul(13))).mul(0.15)
            .add(sin(corner.x.mul(17).add(seed.y)).mul(0.075));
        const silhouette = abs(corner.y.add(torn)).mul(0.93)
            .add(abs(corner.x.add(corner.y.mul(0.17))).mul(0.57));
        const paper = smoothstep(0.62, 0.92, silhouette).oneMinus();
        const glowEdge = smoothstep(0.25, 0.65, silhouette).mul(smoothstep(0.18, 0.94, corner.x.add(0.22)));
        const cooling = smoothstep(0.12, 0.94, age);
        const edgeColor = mix(hot, warm, cooling);
        const body = mix(warm, ash.mul(vec3(0.56, 0.40, 0.39)), cooling.mul(0.72).add(0.27));
        const color = mix(body, edgeColor, glowEdge).mul(glowEdge.mul(cooling.oneMinus()).mul(0.78).add(1));

        const life = smoothstep(0.025, 0.18, age).mul(smoothstep(0.60, 0.99, age).oneMinus());
        const enabled = smoothstep(this.density.sub(0.12), this.density, seed.w).oneMinus();
        const reveal = halo.sweep(halo.reveal.progress).covered.mul(halo.projectsFront.covered.oneMinus());
        const opacity = paper.mul(life).mul(enabled).mul(reveal).mul(0.86);
        const material = new NodeMaterial();
        material.positionNode = center.add(wind).add(corners);
        material.fragmentNode = vec4(premultiplied ? color : color.div(opacity.max(0.15)), opacity);
        material.transparent = true;
        material.depthWrite = false;
        material.side = 2;
        material.forceSinglePass = true;
        this.mesh = new Mesh(emberGeometry(halo.mesh.geometry.getAttribute("position").constructor), material);
        this.mesh.frustumCulled = false;
        this.mesh.layers.mask = halo.mesh.layers.mask;
        this.mesh.renderOrder = halo.mesh.renderOrder + 1;
        halo.mesh.add(this.mesh);
    }

    refresh(settings, geometry, startOffset = 0) {
        this.radius.value = geometry.radius;
        this.tube.value = geometry.tube;
        this.startOffset.value = startOffset;
        this.reach.value = Math.max(0, Math.min(settings.emberReach, geometry.radius / geometry.tube * 0.94 - 1 - startOffset));
        this.density.value = settings.emberDensity;
        this.size.value = settings.emberSize;
        this.speed = settings.emberSpeed;
        this.mesh.visible = settings.emberDensity > 0 && this.reach.value > 0;
    }

    advance(delta) {
        this.phase.value = (this.phase.value + Math.min(delta, 0.1) * this.speed * 0.8) % 1;
    }
}
