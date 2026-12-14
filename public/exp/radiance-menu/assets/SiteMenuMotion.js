// Traced from the 1440 × 800 reference at 60 fps, starting on the button press.
const framesPerMillisecond = 60 / 1000;
const stageWidth = 220;
const stageHeight = 265;

// Frame, center X/Y, horizontal/vertical radii, ellipse angle, plus angle.
const shapeTrack = [
    [81, 187.5, 32.5, 18.5, 18.5, 0, 0],
    [82, 187.4, 32.5, 18.7, 18.9, -0.08, -0.1],
    [83, 187.3, 32.6, 19.1, 19.9, -0.24, -0.4],
    [84, 187.12, 32.73, 19.4, 21.58, -0.46, -0.6],
    [86, 186.33, 33.28, 20.47, 27.32, -1.7, -2.2],
    [88, 184.92, 34.26, 23.05, 35.75, -3.75, -5.5],
    [90, 182.53, 35.88, 27.36, 46.04, -6.82, -10.2],
    [92, 178.78, 38.43, 33.99, 57.06, -11.64, -18.0],
    [94, 173.33, 42.09, 42.1, 68.24, -18.74, -29.5],
    [96, 166.96, 46.37, 49.85, 78.94, -29.37, -44.0],
    [98, 161.07, 50.52, 56.41, 88.66, -45.22, -57.8],
    [100, 156.16, 53.87, 61.73, 97.76, -64.99, -69.4],
    [102, 152.22, 56.6, 66.1, 106.2, -83.31, -78.3],
    [104, 149.28, 58.64, 69.99, 114.15, -98.07, -86.7],
    [106, 146.14, 60.67, 73.19, 120.67, -109.48, -92.5],
    [108, 143.7, 62.33, 75.96, 126.87, -118.63, -98.3],
    [110, 141.81, 63.57, 78.39, 132.84, -126.17, -103.2],
    [112, 139.91, 64.8, 80.54, 137.97, -132.55, -107.1],
    [114, 138.17, 66.04, 82.43, 142.5, -137.96, -110.6],
    [116, 136.75, 67.01, 84.11, 146.72, -142.57, -113.6],
    [118, 135.47, 67.91, 85.63, 150.58, -146.61, -116.7],
    [120, 134.39, 68.59, 86.97, 154.29, -150.17, -119.0],
    [123, 132.95, 69.56, 88.73, 159.09, -154.68, -122.2],
    [126, 131.74, 70.35, 90.22, 163.27, -158.41, -124.9],
    [129, 130.64, 71.23, 91.47, 166.61, -161.5, -127.1],
    [132, 129.8, 71.77, 92.52, 169.67, -164.04, -128.9],
    [136, 128.88, 72.4, 93.65, 172.95, -166.74, -130.8],
    [140, 128.19, 72.88, 94.52, 175.49, -168.75, -132.4],
    [145, 127.58, 73.33, 95.27, 177.69, -170.48, -133.8],
    [150, 127.25, 73.5, 95.71, 179.1, -171.47, -134.4],
    [156, 127.12, 73.56, 95.88, 179.67, -171.85, -135],
];

// Each label slides in X while the moving ellipse uncovers it.
const linkTracks = [
    [[81, -18], [92, -16], [98, -9], [104, -5], [111, -3], [121, -1.5], [137, -.5], [156, 0]],
    [[81, -22], [100, -18], [104, -14], [108, -9], [115, -5], [125, -2.5], [137, -1], [156, 0]],
    [[81, -24], [108, -18], [111, -15], [114, -11], [120, -6], [126, -4], [140, -1], [156, 0]],
    [[81, -27], [115, -21], [117, -15], [123, -9], [129, -5], [137, -2], [146, -1], [156, 0]],
];

function sample(track, frame) {
    if (frame <= track[0][0]) return track[0].slice(1);
    const nextIndex = track.findIndex(([time]) => time >= frame);
    if (nextIndex < 0) return track.at(-1).slice(1);
    const [startTime, ...start] = track[nextIndex - 1];
    const [endTime, ...end] = track[nextIndex];
    const fraction = (frame - startTime) / (endTime - startTime);
    return start.map((value, index) => value + (end[index] - value) * fraction);
}

export default function setupSiteMenuMotion(button, menu) {
    menu.insertAdjacentHTML("beforebegin", `<svg class="site-menu__mask" width="0" height="0" aria-hidden="true">
        <defs>
            <clipPath id="site-menu-clip" clipPathUnits="objectBoundingBox">
                <ellipse rx="1" ry="1" />
            </clipPath>
        </defs>
    </svg>`);
    const ellipse = menu.previousElementSibling.querySelector("ellipse");
    const links = [...menu.querySelectorAll("a")];
    for (const link of links) {
        const label = document.createElement("span");
        label.className = "site-menu__label";
        label.append(...link.childNodes);
        link.append(label);
    }
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
    const firstFrame = shapeTrack[0][0];
    const lastFrame = shapeTrack.at(-1)[0];
    let frame = firstFrame;
    let destination = firstFrame;
    let requestId = 0;
    let previousTime = 0;

    function draw() {
        const [x, y, rx, ry, angle, iconAngle] = sample(shapeTrack, frame);
        ellipse.setAttribute("transform",
            `scale(${1 / stageWidth} ${1 / stageHeight}) translate(${x} ${y}) rotate(${angle}) scale(${rx} ${ry})`);
        button.style.setProperty("--menu-icon-angle", `${iconAngle}deg`);
        links.forEach((link, index) => {
            const [offset] = sample(linkTracks[index], frame);
            link.style.setProperty("--menu-link-offset", offset);
        });
    }

    function finish() {
        if (destination === firstFrame) {
            menu.hidden = true;
            button.removeAttribute("data-menu-visible");
        }
    }

    function tick(now) {
        const distance = Math.max(0, now - previousTime) * framesPerMillisecond;
        previousTime = now;
        frame = destination > frame ? Math.min(destination, frame + distance) : Math.max(destination, frame - distance);
        draw();

        requestId = frame === destination ? 0 : requestAnimationFrame(tick);
        if (!requestId) finish();
    }

    function setOpen(open) {
        destination = open ? lastFrame : firstFrame;
        menu.inert = !open;
        if (open && menu.hidden) {
            draw();
            menu.hidden = false;
            button.setAttribute("data-menu-visible", "");
        }
        if (reducedMotion.matches || frame === destination) {
            cancelAnimationFrame(requestId);
            requestId = 0;
            frame = destination;
            draw();
            finish();
        } else if (!requestId) {
            previousTime = performance.now();
            requestId = requestAnimationFrame(tick);
        }
    }

    reducedMotion.addEventListener("change", () => {
        if (requestId && reducedMotion.matches) setOpen(destination === lastFrame);
    });

    return setOpen;
}
