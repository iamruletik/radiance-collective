import {
    At as Vector2, Dt as TextureLoader, P as positionLocal, Q as MeshBasicNodeMaterial,
    Tt as SRGBColorSpace, X as vec3, J as uv, bt as Raycaster, gt as Mesh, ht as Matrix4,
    jt as Vector3, mt as math, p as cos, ut as Group, vt as PlaneGeometry, U as texture, z as sin,
    K as uniform,
} from "./three.tsl-DzeAb1E3.js";

// Card order as in the storyboard ("works"): need.vision, hi def event, HPO.TECH, Cyberus, Units,
// OtoCheck, RoomStake, Boosted, bots. The .mp4 cards play while the ring is on screen.
const images = [
    "project-nv.mp4", "project-hidef.mp4", "project-hpo.mp4", "project-cyberus.jpg", "7-D1SOSP24.jpg",
    "8-DEJnnaIy.jpg", "project-roomstake.jpg", "6-C-L4JkP-.jpg", "2-BRu2vhXa.jpg",
];
const isVideo = file => file.endsWith(".mp4");
const fullTurn = 2 * Math.PI;
export const projectsHold = 4.8;
const burnLead = 0.93;
const burnExit = 5.55;

export const projectMoveEasings = {
    linear: t => t,
    easeIn: t => t ** 3,
    easeOut: t => 1 - (1 - t) ** 3,
    easeInOut: t => t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2,
    smootherStep: t => math.smootherstep(t, 0, 1),
};
const cardsStart = 0.04;
const cardsExit = 4.45;
const titleArrival = 0.37;
const titleSettle = 0.2;

export function applyProjectsPose(pose, settings) {
    pose.lens = settings.lens;
    pose.scale = settings.haloScale;
    pose.positionX = settings.haloX;
    pose.positionY = settings.haloDepth;
    pose.positionZ = settings.haloScreenY;
    pose.rotationX = settings.haloAngle * Math.PI / 180;
}

export default class ProjectsScene {
    constructor(element, { halo, stage, settings, getScroll, timeline, nimbus }) {
        this.element = element;
        this.halo = halo;
        this.stage = stage;
        this.settings = settings;
        this.getScroll = getScroll;
        this.timeline = timeline;
        this.nimbus = nimbus;
        this.group = new Group();
        this.raycaster = new Raycaster();
        this.inverse = new Matrix4();
        this.pointer = new Vector2();
        this.labelPoint = new Vector3();
        this.cardOrigin = new Vector3();
        this.rotation = uniform(0);
        this.cardBow = uniform(0);
        this.tags = element.querySelector(".projects__tags");
        this.intro = element.querySelector(".projects__intro");
        this.introStage = this.intro.parentElement;
        this.introEdgeTop = new Vector3();
        this.introEdgeBottom = new Vector3();
        this.hovered = -1;    }

    setup() {
        const loader = new TextureLoader();
        const textureFor = file => {
            const url = `/assets/${file}`;
            if (!isVideo(file)) {
                let map;
                const loaded = new Promise((resolve, reject) => { map = loader.load(url, resolve, undefined, reject); });
                return { map, loaded };
            }
            const video = Object.assign(document.createElement("video"), {
                src: url, muted: true, loop: true, playsInline: true, preload: "auto", crossOrigin: "anonymous",
            });
            video.setAttribute("muted", "");
            video.setAttribute("playsinline", "");
            // A plain texture over the video element, re-uploaded whenever a new frame is decoded.
            const map = new this.Texture(video);
            const loaded = new Promise((resolve) => {
                if (video.readyState >= 2) resolve(map);
                else video.addEventListener("loadeddata", () => resolve(map), { once: true });
                video.addEventListener("error", () => resolve(map), { once: true });
            });
            map.video = video;
            map.generateMipmaps = false;
            map.minFilter = map.magFilter;
            return { map, loaded };
        };
        // The Texture class is not exported from the bundle; take it from an image texture.
        this.Texture = loader.load(`/assets/${images.find(file => !isVideo(file))}`).constructor;
        const loads = images.map(textureFor);
        for (const { map } of loads) map.colorSpace = SRGBColorSpace;
        this.videos = loads.map(({ map }) => map.video).filter(Boolean);
        this.panels = loads.map(({ map }, index) => this.createPanel(map, index));
        this.halo.mesh.add(this.group);
        this.refresh();
        this.hide();
        this.loaded = Promise.all(loads.map(({ loaded }) => loaded));
    }

    // Videos play only while the ring is visible; every new frame is re-uploaded to its card.
    playVideos(playing) {
        if (playing !== this.videosPlaying) {
            this.videosPlaying = playing;
            for (const video of this.videos) {
                if (playing) video.play().catch(() => {});
                else video.pause();
            }
        }
        if (!playing) return;
        for (const panel of this.panels) {
            const video = panel.map.video;
            if (!video || video.readyState < 2 || video.currentTime === panel.frameTime) continue;
            panel.frameTime = video.currentTime;
            panel.map.needsUpdate = true;
        }
    }

    async preload() {
        const { renderer, camera, scene } = this.stage;
        const textures = await this.loaded;
        textures.forEach(map => renderer.initTexture(map));
        this.group.visible = true;
        try {
            await renderer.compileAsync(this.group, camera, scene);
        } finally {
            this.group.visible = false;
        }
    }

    createPanel(map, index) {
        const panel = {
            angle: (index + 0.5) / images.length * fullTurn,
            arc: uniform(0),
            height: uniform(1),
            radius: uniform(1),
            uvScale: uniform(new Vector2(1, 1)),
        };
        const material = new MeshBasicNodeMaterial({ side: 2 });
        const angle = uv().x.sub(0.5).mul(panel.arc).add(panel.angle);
        const topBow = sin(angle.add(this.rotation)).add(1).mul(this.cardBow);
        const z = positionLocal.y.mul(panel.height).add(positionLocal.y.negate().add(0.5).mul(topBow));
        material.positionNode = vec3(cos(angle).mul(panel.radius), sin(angle).mul(panel.radius), z);
        material.colorNode = texture(map, uv().sub(0.5).mul(panel.uvScale).add(0.5));
        const mesh = new Mesh(new PlaneGeometry(1, 1, 20, 1), material);
        mesh.frustumCulled = false;
        this.group.add(mesh);
        panel.map = map;
        panel.mesh = mesh;
        return panel;
    }

    refresh() {
        const { cardWidth, cardHeight, cardsDepth, cardsX, cardsY, titleScale } = this.settings;
        this.intro.style.setProperty("--projects-title-scale", titleScale);
        this.intro.style.setProperty("--projects-title-fade", `${this.settings.titleFade}s`);
        this.nimbus.engraving.refresh(this.settings);
        this.radius = Math.max(1, this.halo.settings.radius + cardsDepth);
        const arc = fullTurn / this.panels.length * cardWidth / 100;
        this.cardOrigin.set(cardsX, 0, -(this.halo.settings.tube + cardsY + cardHeight / 2));
        this.cardBow.value = Math.min(cardHeight * 0.28, 5.5);
        for (const panel of this.panels) {
            panel.height.value = cardHeight;
            panel.radius.value = this.radius;
            panel.arc.value = arc;
        }
    }

    pick() {
        const { stage } = this;
        const { pointer, camera, canvas } = stage;
        if (!pointer.mouse) return -1;
        const x = (pointer.x + 1) * innerWidth / 2;
        const y = (pointer.y + 1) * innerHeight / 2;
        if (document.elementFromPoint(x, y)?.closest("[data-lenis-prevent], .header a, .header button, .footer a")) {
            return -1;
        }
        this.raycaster.setFromCamera(this.pointer.set(x / canvas.clientWidth * 2 - 1, 1 - y / canvas.clientHeight * 2), camera);
        const ray = this.raycaster.ray.applyMatrix4(this.inverse.copy(this.group.matrixWorld).invert());
        const { origin, direction } = ray;
        const a = direction.x ** 2 + direction.y ** 2;
        const b = origin.x * direction.x + origin.y * direction.y;
        const d = Math.sqrt(b * b - a * (origin.x ** 2 + origin.y ** 2 - this.radius ** 2));
        const halfHeight = this.settings.cardHeight / 2;
        for (const intersection of [(-b - d) / a, (-b + d) / a]) {
            if (!(intersection > 0)) continue;
            const z = origin.z + direction.z * intersection;
            const angle = Math.atan2(origin.y + direction.y * intersection, origin.x + direction.x * intersection);
            if (z > halfHeight || z < this.topBowAt(angle) - halfHeight) continue;
            const index = this.panels.findIndex(panel => panel.mesh.visible &&
                Math.abs(math.euclideanModulo(angle - panel.angle + Math.PI, fullTurn) - Math.PI) < panel.arc.value / 2);
            if (index >= 0) return index;
        }
        return -1;
    }

    topBowAt(angle) {
        return (1 + Math.sin(angle + this.rotation.value)) * this.cardBow.value;
    }

    // The heading fades out (CSS transition) as soon as the first card is on screen.
    setTitleHidden(hidden) {
        if (hidden === this.titleHidden) return;
        this.intro.toggleAttribute("data-title-hidden", hidden);
        this.titleHidden = hidden;
    }

    positionTitle(scroll) {
        // Ease the heading into the center while the halo is still approaching the Projects pose.
        const remaining = Math.max(-scroll, 0);
        const arrival = remaining - titleArrival;
        const settle = math.clamp(arrival / titleSettle, 0, 1);
        const offset = Math.max(arrival - titleSettle, 0) + titleSettle * settle ** 2 / 2;
        const lift = `${((offset - remaining) * this.stage.height).toFixed(2)}px`;
        if (lift === this.titleLift) return;
        this.intro.style.setProperty("--projects-title-lift", lift);
        this.titleLift = lift;
    }

    // Hide the heading once the leading edge of the first card has come onto the screen.
    fadeTitleWithFirstCard() {
        const panel = this.panels[0];
        const edge = panel.angle - panel.arc.value / 2;
        const angle = edge + this.rotation.value;
        if (angle <= -Math.PI / 2) return this.setTitleHidden(true);

        const { camera } = this.stage;
        const x = Math.cos(edge) * panel.radius.value;
        const y = Math.sin(edge) * panel.radius.value;
        const halfHeight = panel.height.value / 2;
        const top = this.introEdgeTop.set(x, y, this.topBowAt(edge) - halfHeight);
        const bottom = this.introEdgeBottom.set(x, y, halfHeight);
        let onScreen = false;
        for (const point of [top, bottom]) {
            point.applyMatrix4(this.group.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
            if (point.z > -camera.near) continue;
            point.applyMatrix4(camera.projectionMatrix);
            if (Math.abs(point.x) <= 1 && Math.abs(point.y) <= 1) onScreen = true;
        }
        this.setTitleHidden(onScreen);
    }

    animateCards(delta) {
        for (const [index, panel] of this.panels.entries()) {
            const aspect = panel.radius.value * panel.arc.value / panel.height.value;
            const image = panel.map.image;
            const width = image?.videoWidth ?? image?.width;
            const height = image?.videoHeight ?? image?.height;
            const imageAspect = width && height ? width / height : aspect;
            const zoom = this.hovered === index ? this.settings.hoverScale : 1;
            panel.uvScale.value.x = math.damp(panel.uvScale.value.x, Math.min(1, aspect / imageAspect) / zoom, 12, delta);
            panel.uvScale.value.y = math.damp(panel.uvScale.value.y, -Math.min(1, imageAspect / aspect) / zoom, 12, delta);
        }
    }

    showHover(index) {
        this.hovered = index;
        this.element.toggleAttribute("data-project-hover", index >= 0);
        if (index < 0) return;
        const { camera, canvas } = this.stage;
        const { angle } = this.panels[index];
        const raised = this.topBowAt(angle) - this.settings.cardHeight / 2 - 0.55;
        this.labelPoint.set(Math.cos(angle) * this.radius, Math.sin(angle) * this.radius, raised);
        this.group.localToWorld(this.labelPoint).project(camera);
        this.tags.style.left = `${(this.labelPoint.x + 1) * canvas.clientWidth / 2}px`;
        this.tags.style.top = `${(1 - this.labelPoint.y) * canvas.clientHeight / 2}px`;
    }

    update(delta) {
        const scroll = this.getScroll();
        const active = scroll >= 0 && scroll < projectsHold;
        const departure = this.timeline.projectDeparture - this.timeline.sections.projects;
        const burn = math.smoothstep(scroll, Math.min(-burnLead, departure), 0);
        const restore = math.smoothstep(scroll, projectsHold, burnExit);
        this.nimbus.setProjectsBurn(burn * (1 - restore));
        // Selected Works lives on the black under the material: it shows wherever the surface
        // has burnt away and goes with the black when the material comes back.
        this.nimbus.engraving.progress.value = 1;
        this.positionTitle(scroll);
        this.element.toggleAttribute("data-projects-active", active);
        const { enterEnd } = this.settings;
        const enter = math.smootherstep(scroll, cardsStart, enterEnd);
        const exit = math.smootherstep(scroll, cardsExit, projectsHold);
        this.group.visible = active && scroll > cardsStart;
        this.playVideos(this.group.visible);
        if (!this.group.visible) {
            this.setTitleHidden(scroll >= projectsHold);
            this.showHover(-1);
            return;
        }

        const { camera } = this.stage;
        // Follow the halo's final pose while keeping card scale independent of the halo controls.
        const inverseScale = 1 / this.halo.mesh.scale.x;
        this.group.scale.setScalar(inverseScale);
        this.group.position.copy(this.cardOrigin).multiplyScalar(inverseScale);
        const orbit = math.clamp(math.inverseLerp(enterEnd, cardsExit, scroll), 0, 1);
        const openingAngle = -Math.PI / 2 - fullTurn / this.panels.length * 1.5 + 0.24;
        const leadIn = (1 - enter) * 2.63;
        const rollOut = exit * 2.63;
        this.rotation.value = openingAngle + leadIn - orbit * fullTurn - rollOut;
        this.group.rotation.z = this.rotation.value;
        for (const panel of this.panels) {
            const angle = this.rotation.value + panel.angle;
            if (exit > 0) {
                // Unwrap the final lap at the back of the cylinder so departing cards cannot reappear on the right.
                const finalAngle = math.euclideanModulo(openingAngle + panel.angle - Math.PI / 2, fullTurn) - Math.PI * 1.5;
                panel.mesh.visible = finalAngle - rollOut > -Math.PI * 1.24;
            } else {
                // The queue enters from the right. Fill the rest of the same track as cards come around.
                panel.mesh.visible = angle < Math.PI / 2;
            }
        }
        camera.updateMatrixWorld();
        this.group.updateWorldMatrix(true, false);
        this.fadeTitleWithFirstCard();
        this.showHover(this.pick());
        this.animateCards(delta);
    }

    hide() {
        this.nimbus.setProjectsBurn(0);
        this.positionTitle(0);
        this.element.removeAttribute("data-projects-active");
        this.group.visible = false;
        this.playVideos(false);
        this.setTitleHidden(false);
        this.showHover(-1);
    }
}
