import { Et as Scene, _t as PerspectiveCamera, at as Renderer, ut as Group } from "./three.tsl-DzeAb1E3.js";
import CameraRig from "./CameraRig.js";
import ProjectsScene, { projects, projectsHold } from "./ProjectsScene.js";
import { cameraSettings, pose, settings } from "./ProjectsSettings.js";

const element = document.querySelector(".projects");
const canvas = document.querySelector(".projects-canvas");

function showFallback() {
    canvas.hidden = true;
    element.setAttribute("data-static", "");
    const gallery = document.createElement("div");
    gallery.className = "projects__fallback";
    for (const project of projects) {
        const figure = document.createElement("figure");
        const isVideo = project.cover.endsWith(".mp4");
        const cover = document.createElement(isVideo ? "video" : "img");
        cover.src = new URL(`./${project.cover}`, import.meta.url).href;
        if (isVideo) {
            cover.controls = true;
            cover.playsInline = true;
            cover.preload = "metadata";
            cover.setAttribute("aria-label", project.name);
        } else {
            cover.loading = "lazy";
            cover.alt = "";
        }
        const caption = document.createElement("figcaption");
        caption.textContent = project.caption;
        figure.append(cover, caption);
        gallery.append(figure);
    }
    element.append(gallery);
}

async function start() {
    const scene = new Scene();
    const camera = new PerspectiveCamera(50, 1, 1, 10000);
    camera.up.set(0, 0, -1);
    const cameraRig = new CameraRig(camera, cameraSettings);
    const adapter = await navigator.gpu?.requestAdapter().catch(() => null);
    const renderer = new Renderer({ canvas, alpha: true, antialias: true, forceWebGL: !adapter });
    try {
        await renderer.init();
    } catch (error) {
        renderer.dispose();
        throw error;
    }
    renderer.setClearColor(0x000000, 0);
    const pointer = { x: 0, y: 0, mouse: false };
    const stage = { scene, camera, canvas, renderer, pointer, height: 0 };
    const fov = 2 * Math.atan(12 / settings.lens) * 180 / Math.PI;
    const cardRig = new Group();
    cardRig.position.set(pose.x, pose.y, pose.z);
    cardRig.rotation.x = pose.angle * Math.PI / 180;
    scene.add(cardRig);

    function resize() {
        stage.height = canvas.clientHeight;
        camera.aspect = canvas.clientWidth / stage.height;
        camera.updateProjectionMatrix();
        renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
        renderer.setSize(canvas.clientWidth, stage.height, false);
    }
    resize();
    cameraRig.update(fov, pointer, 0);
    const getScroll = () => -element.getBoundingClientRect().top / stage.height;
    const gallery = new ProjectsScene(element, { cardRig, stage, settings, getScroll });
    gallery.setup();
    await gallery.preload();

    addEventListener("resize", resize);
    addEventListener("pointermove", event => {
        pointer.x = event.clientX / innerWidth * 2 - 1;
        pointer.y = event.clientY / innerHeight * 2 - 1;
        pointer.mouse = event.pointerType === "mouse";
    });
    document.documentElement.addEventListener("pointerleave", () => { pointer.mouse = false; });
    let last = performance.now();
    let wasActive = false;
    renderer.setAnimationLoop(time => {
        const delta = Math.min(0.05, Math.max(0, (time - last) / 1000));
        last = time;
        const active = getScroll() < projectsHold;
        if (active || wasActive) {
            cameraRig.update(fov, pointer, delta);
            gallery.update(delta);
            renderer.render(scene, camera);
        }
        wasActive = active;
    });
}

start().catch(error => {
    console.info("Showing the project covers without 3D.", error);
    showFallback();
});
