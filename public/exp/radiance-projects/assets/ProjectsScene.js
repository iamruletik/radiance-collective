import {
    At as Vector2, Dt as TextureLoader, P as positionLocal, Q as MeshBasicNodeMaterial,
    Tt as SRGBColorSpace, X as vec3, Y as vec2, J as uv, bt as Raycaster, gt as Mesh, ht as Matrix4,
    jt as Vector3, mt as math, p as cos, ut as Group, vt as PlaneGeometry, U as texture, z as sin,
    H as step, K as uniform, T as mix,
} from "./three.tsl-DzeAb1E3.js";

// Cards as in the storyboard, in ring order. `cover` is the card (the .mp4
// covers play while the ring is on screen), `hover` replaces it under the pointer, and `cursor` is
// what the pointer becomes over the card: one PNG, or several shown in turn (cursorInterval).
// Cursor PNGs are 2× exports; shown at half their pixel size at 1440 wide (scaled with the
// page's rem) times the Cursor Scale control.
export const projects = [
    { name: "need.vision", caption: "need.vision — Marketing for\nReal Estate Developers.", cover: "card-01-nv.jpg", hover: "card-01-nv-hover.png",
        cursor: ["cursor-01-nv-1.png", "cursor-01-nv-2.png", "cursor-01-nv-3.png", "cursor-01-nv-4.png", "cursor-01-nv-5.png"] },
    { name: "HiDef", caption: "Hi Def Event Group Website\n& Visual Identity",
        cover: "card-02-hidef.png", cursor: ["cursor-02-hidef.png"] },
    { name: "Cyberus", caption: "Cyberus – the largest\ncybersecurity fund",
        cover: "card-04-cyberus.jpg", hover: "card-04-cyberus-hover.jpg", cursor: ["cursor-04-cyberus.png"] },
    { name: "HPO", caption: "HPO — Next-generation clinic\nmanagement.",
        cover: "project-hpo.mp4", cropAnchor: 0, cursor: ["cursor-03-hpo.png"], cursorBlend: "difference" },
    { name: "Units", caption: "Units™ — Autonomous\nCommunity", cover: "project-units.mp4", cursor: ["cursor-05-units.png"] },
    { name: "Otoswap", caption: "Otoswap — digital car deals\nwith better prices.",
        cover: "card-06-otoswap.jpg", cursor: ["cursor-06-otoswap.png"] },
    { name: "RoomStake", caption: "RoomStake – The No-Loss\nBlockchain Lottery",
        cover: "project-roomstake.mp4", cropAnchor: 1, cursor: ["cursor-07-roomstake.png"] },
    { name: "Lamborghini", caption: "Lamborghini //\nDigital Experience Concept",
        cover: "card-08-lamborghini.jpg", cursor: ["cursor-08-lamborghini.png"] },
    { name: "b_dapp", caption: "SDK Platform bidapp", cover: "card-09-bdapp.png", cursor: ["cursor-09-bdapp.png"] },
];
const images = projects.map(project => project.cover);
const isVideo = file => file.endsWith(".mp4");
const fullTurn = 2 * Math.PI;
const cardSegments = 20;
export const projectsHold = 4.8;

const cardsStart = 0.04;
const cardsExit = 4.45;
const titleArrival = 0.37;
const titleSettle = 0.2;
const captionLineOffset = 30;
const captionBelowMask = "translateY(calc(100% + 2 * var(--projects-caption-bleed)))";

export default class ProjectsScene {
    constructor(element, { cardRig, stage, settings, getScroll }) {
        this.element = element;
        this.cardRig = cardRig;
        this.stage = stage;
        this.settings = settings;
        this.getScroll = getScroll;
        this.group = new Group();
        this.raycaster = new Raycaster();
        this.inverse = new Matrix4();
        this.pointer = new Vector2();
        this.cardOrigin = new Vector3();
        this.rotation = uniform(0);
        this.cardBow = uniform(0);
        this.intro = element.querySelector(".projects__intro");
        this.introStage = this.intro.parentElement;
        this.introEdgeTop = new Vector3();
        this.introEdgeBottom = new Vector3();
        this.caption = element.querySelector(".projects__caption");
        this.captionText = this.caption.querySelector("p");
        this.captionPoint = new Vector3();
        this.reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
        this.captionLeaving = false;
        this.hovered = -1;
    }

    setup() {
        const loader = new TextureLoader();
        const textureFor = file => {
            const url = new URL(`./${file}`, import.meta.url).href;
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
            // Upload the decoded frame through a canvas so both renderer backends can sample it.
            const frame = document.createElement("canvas");
            frame.width = frame.height = 1;
            const context = frame.getContext("2d", { alpha: false });
            const map = new this.Texture(frame);
            map.video = video;
            map.drawFrame = () => context.drawImage(video, 0, 0, frame.width, frame.height);
            const loaded = new Promise(resolve => {
                function drawFirstFrame() {
                    frame.width = Math.min(1280, video.videoWidth);
                    frame.height = Math.round(frame.width * video.videoHeight / video.videoWidth);
                    map.drawFrame();
                    map.needsUpdate = true;
                    resolve(map);
                }
                if (video.readyState >= 2) drawFirstFrame();
                else video.addEventListener("loadeddata", drawFirstFrame, { once: true });
                video.addEventListener("error", () => resolve(map), { once: true });
            });
            map.generateMipmaps = false;
            map.minFilter = map.magFilter;
            return { map, loaded };
        };
        // The Texture class is not exported from the bundle; take it from an image texture.
        this.Texture = loader.load(new URL(`./${images.find(file => !isVideo(file))}`, import.meta.url).href).constructor;
        const loads = images.map(textureFor);
        const hovers = projects.map(project => project.hover ? textureFor(project.hover) : null);
        for (const { map } of [...loads, ...hovers.filter(Boolean)]) map.colorSpace = SRGBColorSpace;
        this.videos = loads.map(({ map }) => map.video).filter(Boolean);
        this.panels = loads.map(({ map }, index) => this.createPanel(map, hovers[index]?.map ?? map, index));
        this.setupCursor();
        this.cardRig.add(this.group);
        this.refresh();
        this.hide();
        this.loaded = Promise.all([...loads, ...hovers.filter(Boolean)].map(({ loaded }) => loaded));
    }

    // The pointer over a card becomes that project's logo (a fixed layer that follows it).
    setupCursor() {
        this.cursor = document.createElement("div");
        this.cursor.className = "project-cursor";
        this.cursor.setAttribute("aria-hidden", "true");
        this.cursorImages = projects.map(project => project.cursor.map((file) => {
            const image = new Image();
            image.src = new URL(`./${file}`, import.meta.url).href;
            image.alt = "";
            image.decoding = "async";
            image.hidden = true;
            // Figma size at 1440 wide, as rem (1rem = 10px there); the PNGs are 2×.
            image.addEventListener("load", () => {
                image.style.width = `calc(${image.naturalWidth / 20}rem * var(--project-cursor-scale, 1))`;
            }, { once: true });
            this.cursor.append(image);
            return image;
        }));
        document.body.append(this.cursor);
        this.cursorProject = -1;
        this.cursorFrame = 0;
    }

    // Shows the hovered project's cursor at the pointer, stepping through its PNGs if it has several.
    updateCursor(index) {
        const active = index >= 0;
        document.documentElement.toggleAttribute("data-project-cursor", active);
        if (index !== this.cursorProject) {
            this.cursorImages[this.cursorProject]?.forEach(image => { image.hidden = true; });
            this.cursorProject = index;
            this.cursorFrame = 0;
            this.cursorSwitchedAt = performance.now();
            this.cursor.toggleAttribute("data-difference", projects[index]?.cursorBlend === "difference");
            if (active) this.cursorImages[index][0].hidden = false;
        }
        if (!active) return;
        const scale = String(this.settings.cursorScale ?? 0.6);
        if (scale !== this.cursorScale) {
            this.cursor.style.setProperty("--project-cursor-scale", scale);
            this.cursorScale = scale;
        }
        const frames = this.cursorImages[index];
        const interval = Math.max(0.01, this.settings.cursorInterval ?? 0.30) * 1000;
        if (frames.length > 1 && performance.now() - this.cursorSwitchedAt >= interval) {
            frames[this.cursorFrame].hidden = true;
            this.cursorFrame = (this.cursorFrame + 1) % frames.length;
            frames[this.cursorFrame].hidden = false;
            this.cursorSwitchedAt = performance.now();
        }
        const { pointer } = this.stage;
        const x = (pointer.x + 1) * innerWidth / 2;
        const y = (pointer.y + 1) * innerHeight / 2;
        this.cursor.style.transform = `translate(${x}px, ${y}px)`;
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
            if (!video || !panel.mesh.visible || video.readyState < 2 || video.currentTime === panel.frameTime) continue;
            panel.frameTime = video.currentTime;
            panel.map.drawFrame();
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

    createPanel(map, hoverMap, index) {
        const panel = {
            angle: (index + 0.5) / images.length * fullTurn,
            arc: uniform(0),
            height: uniform(1),
            radius: uniform(1),
            uvScale: uniform(new Vector2(1, 1)),
            contain: projects[index].contain,
            hoverMix: uniform(0),
            hasHover: hoverMap !== map,
        };
        const material = new MeshBasicNodeMaterial({ side: 2 });
        const angle = uv().x.sub(0.5).mul(panel.arc).add(panel.angle);
        const topBow = sin(angle.add(this.rotation)).add(1).mul(this.cardBow);
        const z = positionLocal.y.mul(panel.height).add(positionLocal.y.negate().add(0.5).mul(topBow));
        material.positionNode = vec3(cos(angle).mul(panel.radius), sin(angle).mul(panel.radius), z);
        // Anchor vertical cropping at the top (0), center (0.5), or bottom (1) of the card.
        const cropAnchor = projects[index].cropAnchor ?? 0.5;
        const cardUv = uv().sub(vec2(0.5, cropAnchor)).mul(panel.uvScale).add(vec2(0.5, 1 - cropAnchor));
        let cover = panel.hasHover
            ? mix(texture(map, cardUv), texture(hoverMap, cardUv), panel.hoverMix)
            : texture(map, cardUv);
        if (panel.contain) {
            const fromCenter = cardUv.sub(0.5).abs();
            const inside = step(fromCenter.x.max(fromCenter.y), 0.5);
            cover = mix(vec3(1), cover.rgb, inside);
        }
        material.colorNode = cover;
        const mesh = new Mesh(new PlaneGeometry(1, 1, cardSegments, 1), material);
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
        this.radius = Math.max(1, this.settings.orbitRadius + cardsDepth);
        const arc = fullTurn / this.panels.length * cardWidth / 100;
        this.cardOrigin.set(cardsX, 0, -(this.settings.orbitPadding + cardsY + cardHeight / 2));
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

    positionHoverCaption() {
        const { camera, height } = this.stage;
        const point = this.captionPoint;
        let top = -Infinity;
        for (const panel of this.panels) {
            if (!panel.mesh.visible) continue;
            const { angle, arc, radius } = panel;
            const halfHeight = panel.height.value / 2;
            for (let i = 0; i <= cardSegments; i++) {
                const edge = angle + (i / cardSegments - 0.5) * arc.value;
                point.set(Math.cos(edge) * radius.value, Math.sin(edge) * radius.value, this.topBowAt(edge) - halfHeight);
                point.applyMatrix4(this.group.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
                if (point.z > -camera.near) continue;
                point.applyMatrix4(camera.projectionMatrix);
                if (Math.abs(point.x) <= 1) top = Math.max(top, point.y);
            }
        }
        if (!Number.isFinite(top)) return;
        const center = ((1 - math.clamp(top, -1, 1)) * height / 4).toFixed(2) + "px";
        if (center === this.captionCenter) return;
        this.caption.style.setProperty("--projects-caption-center", center);
        this.captionCenter = center;
    }

    animateCards(delta) {
        for (const [index, panel] of this.panels.entries()) {
            const aspect = panel.radius.value * panel.arc.value / panel.height.value;
            const image = panel.map.image;
            const width = image?.videoWidth ?? image?.width;
            const height = image?.videoHeight ?? image?.height;
            const imageAspect = width && height ? width / height : aspect;
            const fit = panel.contain ? Math.max : Math.min;
            panel.uvScale.value.x = fit(1, aspect / imageAspect);
            panel.uvScale.value.y = -fit(1, imageAspect / aspect);
            if (panel.hasHover) panel.hoverMix.value = math.damp(panel.hoverMix.value, Number(this.hovered === index), 14, delta);
        }
    }

    showHover(index) {
        if (index === this.hovered) return;
        this.hovered = index;
        this.element.toggleAttribute("data-project-hover", index >= 0);
        this.updateHoverCaption();
    }

    async updateHoverCaption() {
        // The current caption leaves once. Changes during that exit only update the next target.
        if (this.captionLeaving) return;
        if (this.captionText.childElementCount) {
            this.captionLeaving = true;
            if (!this.reducedMotion.matches) {
                const exits = Array.from(this.captionText.children, (mask, index) => {
                    const line = mask.firstElementChild;
                    const transform = getComputedStyle(line).transform;
                    line.getAnimations().forEach(animation => animation.cancel());
                    return line.animate([{ transform }, { transform: captionBelowMask }], {
                        duration: 170,
                        delay: index * captionLineOffset,
                        easing: "cubic-bezier(0.4, 0, 0.8, 1)",
                        fill: "both",
                    }).finished;
                });
                await Promise.allSettled(exits);
            }
            this.captionText.replaceChildren();
            this.captionLeaving = false;
        }

        const project = projects[this.hovered];
        if (!project) return;
        for (const [index, text] of project.caption.split("\n").entries()) {
            const mask = document.createElement("span");
            mask.className = "projects__caption-line";
            const line = document.createElement("span");
            line.textContent = text;
            mask.append(line);
            this.captionText.append(mask);
            if (!this.reducedMotion.matches) {
                line.animate([{ transform: captionBelowMask }, { transform: "translateY(0)" }], {
                    duration: 240,
                    delay: index * captionLineOffset,
                    easing: "cubic-bezier(0.22, 1, 0.36, 1)",
                    fill: "both",
                });
            }
        }
    }

    update(delta) {
        const scroll = this.getScroll();
        const active = scroll >= 0 && scroll < projectsHold;
        this.positionTitle(scroll);
        this.element.toggleAttribute("data-projects-active", active);
        const { enterEnd } = this.settings;
        const enter = math.smootherstep(scroll, cardsStart, enterEnd);
        const exit = math.smootherstep(scroll, cardsExit, projectsHold);
        this.group.visible = active && scroll > cardsStart;
        if (!this.group.visible) {
            this.playVideos(false);
            this.setTitleHidden(scroll >= projectsHold);
            this.showHover(-1);
            this.updateCursor(-1);
            return;
        }

        const { camera } = this.stage;
        this.group.position.copy(this.cardOrigin);
        const orbit = math.clamp(math.inverseLerp(enterEnd, cardsExit, scroll), 0, 1);
        const openingAngle = -Math.PI / 2 - fullTurn / this.panels.length * 1.5 + 0.24;
        const leadIn = (1 - enter) * 2.63;
        const rollOut = exit * 2.63;
        this.rotation.value = openingAngle + leadIn - orbit * fullTurn - rollOut;
        this.group.rotation.z = this.rotation.value;
        for (const panel of this.panels) {
            // Each card makes one lap only: it comes in from the right (behind the camera at π/2),
            // crosses the screen, and is dropped once it is behind the camera again (-3π/2), so the
            // queue never comes round a second time.
            const angle = this.rotation.value + panel.angle;
            panel.mesh.visible = angle < Math.PI / 2 && angle > -Math.PI * 1.5;
        }
        this.playVideos(true);
        camera.updateMatrixWorld();
        this.group.updateWorldMatrix(true, false);
        this.fadeTitleWithFirstCard();
        this.showHover(this.pick());
        if (this.hovered >= 0) this.positionHoverCaption();
        this.updateCursor(this.hovered);
        this.animateCards(delta);
    }

    hide() {
        this.positionTitle(0);
        this.element.removeAttribute("data-projects-active");
        this.group.visible = false;
        this.playVideos(false);
        this.setTitleHidden(false);
        this.showHover(-1);
        this.updateCursor(-1);
    }
}
