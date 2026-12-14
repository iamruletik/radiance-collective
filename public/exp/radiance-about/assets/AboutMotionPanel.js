import { motion } from "./AboutMotion.js";

const sections = [
    {
        key: "showreel",
        label: "Showreel",
        fields: [
            ["growth", "Desktop scroll growth (px)", 0, 1000, 1],
            ["mobileGrowth", "Mobile scroll growth (px)", 0, 1000, 1],
            ["openDuration", "Open duration (ms)", 0, 5000, 10],
            ["closeDuration", "Close duration (ms)", 0, 5000, 10],
        ],
        curves: [],
        editors: [
            ["growEase", "Desktop scroll easing"],
            ["mobileGrowEase", "Mobile scroll easing"],
            ["openEase", "Open easing"],
            ["closeEase", "Close easing"],
        ],
    },
    {
        key: "ideasReveal",
        label: "Ideas text reveal",
        fields: [
            ["trigger", "Start at viewport height (%)", 10, 100, 1],
            ["headingDuration", "Heading word duration (ms)", 50, 4000, 10],
            ["headingStagger", "Delay between words (ms)", 0, 1000, 5],
            ["copyDelay", "Paragraph start delay (ms)", 0, 4000, 10],
            ["copyDuration", "Paragraph line duration (ms)", 50, 4000, 10],
            ["copyStagger", "Delay between lines (ms)", 0, 1000, 5],
        ],
        curves: [],
        editors: [["headingEase", "Heading easing"], ["copyEase", "Paragraph easing"]],
    },
    {
        key: "ideas",
        label: "Ideas → torus",
        fields: [
            ["gap", "Text → torus gap (px)", -400, 800, 1],
            ["speed", "Scroll speed (×)", .25, 4, .05],
            ["approach", "Delay before text fade (ms)", 0, 3000, 10],
            ["fade", "Text fade (ms)", 50, 3000, 10],
            ["flight", "Word flight (ms)", 50, 3000, 10],
            ["rotationSpeed", "Rotation speed (×)", 0, 4, .05],
            ["dashSpeed", "Dash speed (×)", 0, 4, .05],
        ],
        curves: [["flightEase", "Word flight"]],
    },
];

function element(tag, description) {
    const node = document.createElement(tag);
    if (description) node.textContent = description;
    return node;
}

function numberField(label, value, min, max, step, update) {
    const row = element("label", label);
    const input = element("input");
    Object.assign(input, { type: "number", value, min, max, step });
    input.addEventListener("input", () => {
        const number = input.valueAsNumber;
        if (Number.isFinite(number) && number >= min && number <= max) update(number);
    });
    row.append(input);
    return { row, input };
}

function setupCurveEditor(container, valuesForCurve, onChange) {
    const canvas = element("canvas");
    canvas.width = 520;
    canvas.height = 240;
    canvas.setAttribute("aria-hidden", "true");
    const ctx = canvas.getContext("2d");
    const inputs = element("div");
    inputs.className = "about-motion-panel__curve-inputs";
    const margin = 24;
    const width = canvas.width - margin * 2;
    const height = canvas.height - margin * 2;
    const posX = x => margin + x * width;
    const posY = y => margin + (.25 + 1 - y) * height / 1.5;
    let handle = -1;

    const fields = ["X1", "Y1", "X2", "Y2"].map((key, index) => {
        const isX = index % 2 === 0;
        const field = numberField(key, valuesForCurve()[index], isX ? 0 : -.25, isX ? 1 : 1.25, .01, value => {
            valuesForCurve()[index] = value;
            draw();
            onChange();
        });
        inputs.append(field.row);
        return field.input;
    });

    function draw() {
        const [x1, y1, x2, y2] = valuesForCurve();
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = "#f6f6f6";
        ctx.fillRect(posX(0), posY(1), width, posY(0) - posY(1));
        ctx.beginPath();
        ctx.strokeStyle = "#aaa";
        ctx.lineWidth = 2;
        ctx.moveTo(posX(0), posY(0));
        ctx.lineTo(posX(x1), posY(y1));
        ctx.moveTo(posX(1), posY(1));
        ctx.lineTo(posX(x2), posY(y2));
        ctx.stroke();
        ctx.beginPath();
        ctx.strokeStyle = "#111";
        ctx.lineWidth = 4;
        ctx.moveTo(posX(0), posY(0));
        ctx.bezierCurveTo(posX(x1), posY(y1), posX(x2), posY(y2), posX(1), posY(1));
        ctx.stroke();
        for (const [x, y] of [[x1, y1], [x2, y2]]) {
            ctx.beginPath();
            ctx.arc(posX(x), posY(y), 8, 0, 2 * Math.PI);
            ctx.fillStyle = "#111";
            ctx.fill();
        }
    }

    function point(event) {
        const rect = canvas.getBoundingClientRect();
        return [
            (event.clientX - rect.left) * canvas.width / rect.width,
            (event.clientY - rect.top) * canvas.height / rect.height,
        ];
    }

    canvas.addEventListener("pointerdown", event => {
        const [x, y] = point(event);
        const values = valuesForCurve();
        const distances = [0, 2].map(index => Math.hypot(x - posX(values[index]), y - posY(values[index + 1])));
        const closest = Math.min(...distances);
        if (closest > 28) return;
        handle = distances.indexOf(closest) * 2;
        canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener("pointermove", event => {
        if (handle < 0 || !canvas.hasPointerCapture(event.pointerId)) return;
        const [x, y] = point(event);
        const values = valuesForCurve();
        values[handle] = Math.round(Math.max(0, Math.min(1, (x - margin) / width)) * 100) / 100;
        values[handle + 1] = Math.round(Math.max(-.25, Math.min(1.25, 1.25 - (y - margin) * 1.5 / height)) * 100) / 100;
        refresh();
        onChange();
    });
    canvas.addEventListener("lostpointercapture", () => { handle = -1; });

    function refresh() {
        valuesForCurve().forEach((value, index) => { fields[index].value = value; });
        draw();
    }

    container.append(canvas, inputs);
    refresh();
    return refresh;
}

function setupCurve(container, onChange, mobile) {
    const label = element("label", "Easing curve");
    const select = element("select");
    select.setAttribute("aria-label", "Easing curve");
    const curves = sections.flatMap(({ key, curves, layout }) => curves.map(([property, name]) => ({
        key,
        name,
        layout,
        values: motion[key][property],
    })));
    for (const { name } of curves) select.append(element("option", name));
    label.append(select);
    const picked = () => curves[select.selectedIndex];
    container.append(label);
    const refresh = setupCurveEditor(container, () => picked().values, () => onChange(picked().key));

    select.addEventListener("change", refresh);
    function updateOptions() {
        for (const [index, { layout }] of curves.entries()) {
            const inactive = layout === (mobile.matches ? "desktop-gallery" : "cylinder");
            select.options[index].disabled = inactive;
            select.options[index].hidden = inactive;
        }
        if (select.options[select.selectedIndex].disabled) select.selectedIndex = 0;
        refresh();
    }
    mobile.addEventListener("change", updateOptions);
    updateOptions();
}

function setupSettingsExport(container) {
    const copy = element("button", "Copy all settings");
    copy.type = "button";
    const status = element("p");
    status.setAttribute("role", "status");
    const text = element("textarea");
    text.className = "about-motion-panel__export-text";
    text.setAttribute("aria-label", "Motion settings JSON");
    text.readOnly = true;
    text.hidden = true;
    copy.addEventListener("click", async () => {
        const json = JSON.stringify(motion, null, 2);
        try {
            await navigator.clipboard.writeText(json);
            status.textContent = "Settings copied.";
            text.hidden = true;
        } catch {
            status.textContent = "Copy the selected settings.";
            text.value = json;
            text.hidden = false;
            text.focus();
            text.select();
        }
    });
    container.append(copy, status, text);
}

export function setupMotionPanel({ onChange, previewIdeas, previewReveal, openShowreel, mobile }) {
    const panel = element("details");
    const body = element("div");
    panel.className = "about-motion-panel";
    body.className = "about-motion-panel__body";
    panel.append(element("summary", "Motion controls"), body);
    setupSettingsExport(body);
    for (const { key, label, fields, layout, editors } of sections) {
        const group = element("fieldset");
        const refreshFields = [];
        if (layout) group.className = `about-motion-panel__${layout}`;
        group.append(element("legend", label));
        for (const [property, name, min, max, step] of fields) {
            const { row, input } = numberField(name, motion[key][property], min, max, step, value => {
                motion[key][property] = value;
                onChange(key);
            });
            group.append(row);
            refreshFields.push(() => { input.value = motion[key][property]; });
        }
        if (key === "showreel") {
            const open = element("button", "Open showreel");
            open.type = "button";
            open.addEventListener("click", openShowreel);
            group.append(open);
        }
        if (key === "ideasReveal") {
            const replay = element("button", "Preview text reveal");
            replay.type = "button";
            replay.addEventListener("click", previewReveal);
            group.append(replay);
        }
        for (const [property, label] of editors ?? []) {
            const editor = element("fieldset");
            editor.append(element("legend", label));
            const refresh = setupCurveEditor(editor, () => motion[key][property], () => onChange(key));
            group.append(editor);
            refreshFields.push(refresh);
        }
        if (key === "menuHover") {
            document.addEventListener("menu-hover-settings-sync", () => {
                for (const refresh of refreshFields) refresh();
            });
        }
        body.append(group);
    }

    setupCurve(body, onChange, mobile);
    const ideas = element("button", "Go to ideas storyboard");
    ideas.type = "button";
    ideas.addEventListener("click", previewIdeas);
    body.append(ideas);
    document.body.append(panel);
}
