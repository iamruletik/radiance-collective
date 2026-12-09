import { gradientStopsFor, GRADIENT_SIZE, MAX_GRADIENT_STOPS, shuffleGradientStops } from "./GradientStops.mjs";
import { buildGradientRamp } from "./PowderGradientMap.js";

function closestPosition(stops, requested, ignored = -1) {
    const occupied = new Set(stops.filter((_, i) => i !== ignored).map(stop => stop.position));
    const start = Math.max(0, Math.min(GRADIENT_SIZE - 1, Math.round(requested)));
    for (let distance = 0; distance < GRADIENT_SIZE; distance++) {
        const right = start + distance;
        if (right < GRADIENT_SIZE && !occupied.has(right)) return right;
        const left = start - distance;
        if (left >= 0 && !occupied.has(left)) return left;
    }
}

function loadStyle() {
    if (document.querySelector('link[data-gradient-editor]')) return;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = new URL("./GradientEditor.css", import.meta.url).href;
    link.dataset.gradientEditor = "";
    document.head.append(link);
}

export default class GradientEditor {
    constructor(settings, onChange) {
        loadStyle();
        this.settings = settings;
        this.onChange = onChange;
        this.selected = 0;
        this.element = document.createElement("div");
        this.element.className = "gradient-editor";
        this.element.innerHTML = `
            <div class="gradient-editor__track">
                <canvas aria-label="Full gradient around the ring" width="512" height="1"></canvas>
                <div class="gradient-editor__stops" role="group" aria-label="Gradient color stops"></div>
            </div>
            <div class="gradient-editor__values">
                <label>Color <input type="color" aria-label="Stop color"></label>
                <label>Position <input type="number" aria-label="Stop position (%)" min="0" max="99.9" step="0.1">%</label>
            </div>
            <div class="gradient-editor__actions">
                <button type="button" data-action="add">Add Stop</button>
                <button type="button" data-action="remove">Remove</button>
                <button type="button" data-action="repeat">Repeat ×2</button>
                <button type="button" data-action="shuffle">Shuffle</button>
            </div>`;
        this.ramp = this.element.querySelector("canvas");
        this.context = this.ramp.getContext("2d");
        this.image = this.context.createImageData(this.ramp.width, 1);
        this.stopsElement = this.element.querySelector(".gradient-editor__stops");
        this.positionInput = this.element.querySelector('input[type="number"]');
        this.colorInput = this.element.querySelector('input[type="color"]');
        this.buttons = Object.fromEntries([...this.element.querySelectorAll("[data-action]")]
            .map(button => [button.dataset.action, button]));
        this.ramp.addEventListener("dblclick", event => this.addStop(this.pointerPosition(event)));
        this.positionInput.addEventListener("change", () => {
            if (Number.isFinite(this.positionInput.valueAsNumber)) this.move(this.selected, this.positionInput.valueAsNumber * 10);
            this.updateSelection();
        });
        this.colorInput.addEventListener("input", () => this.editStop(this.selected, { color: this.colorInput.value }));
        this.buttons.add.addEventListener("click", () => this.addStop());
        this.buttons.remove.addEventListener("click", () => this.removeStop());
        this.buttons.shuffle.addEventListener("click", () => this.commit(shuffleGradientStops(this.stops)));
        this.buttons.repeat.addEventListener("click", () => this.repeatStops());
        this.handles = [];
        this.refresh();
    }

    refresh() {
        const stops = gradientStopsFor(this.settings);
        const signature = JSON.stringify(stops);
        if (signature === this.signature) return;
        this.signature = signature;
        this.stops = stops;
        this.selected = Math.min(this.selected, stops.length - 1);
        buildGradientRamp(stops, this.image.data);
        this.context.putImageData(this.image, 0, 0);
        while (this.handles.length > stops.length) this.handles.pop().remove();
        while (this.handles.length < stops.length) this.addHandle();
        for (const [i, stop] of stops.entries()) {
            const handle = this.handles[i];
            handle.style.left = `${stop.position / 10}%`;
            handle.style.setProperty("--stop-color", stop.color);
            handle.setAttribute("aria-label", `Color stop ${i + 1}, ${stop.position / 10}%, ${stop.color}`);
        }
        this.updateSelection();
        this.buttons.add.disabled = stops.length >= MAX_GRADIENT_STOPS;
        this.buttons.remove.disabled = stops.length <= 2;
        this.buttons.repeat.disabled = stops.length * 2 > MAX_GRADIENT_STOPS;
    }

    addHandle() {
        const index = this.handles.length;
        const handle = document.createElement("button");
        handle.type = "button";
        handle.className = "gradient-editor__stop";
        handle.addEventListener("focus", () => this.select(index));
        handle.addEventListener("pointerdown", event => {
            if (event.button !== 0) return;
            this.select(index);
            handle.focus({ preventScroll: true });
            this.dragX = event.clientX;
            this.dragPosition = this.stops[index].position;
            handle.setPointerCapture(event.pointerId);
        });
        handle.addEventListener("pointermove", event => {
            if (!handle.hasPointerCapture(event.pointerId)) return;
            const width = this.ramp.getBoundingClientRect().width;
            this.move(index, this.dragPosition + (event.clientX - this.dragX) * GRADIENT_SIZE / width);
        });
        handle.addEventListener("keydown", event => {
            if (event.key === "Delete" || event.key === "Backspace") {
                event.preventDefault();
                this.removeStop();
                this.handles[this.selected].focus();
            } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
                event.preventDefault();
                const step = event.shiftKey ? 50 : 10;
                this.move(index, this.stops[index].position + (event.key === "ArrowLeft" ? -step : step));
            }
        });
        this.stopsElement.append(handle);
        this.handles.push(handle);
    }

    select(index) {
        this.selected = index;
        this.updateSelection();
    }

    updateSelection() {
        const stop = this.stops[this.selected];
        this.colorInput.value = stop.color;
        this.positionInput.value = (stop.position / 10).toFixed(1);
        this.handles.forEach((handle, i) => handle.setAttribute("aria-pressed", String(i === this.selected)));
    }

    pointerPosition(event) {
        const rect = this.ramp.getBoundingClientRect();
        return (event.clientX - rect.left) * GRADIENT_SIZE / rect.width;
    }

    commit(stops) {
        this.settings.gradientStops = stops;
        this.refresh();
        this.onChange();
    }

    editStop(index, patch) {
        this.commit(this.stops.map((stop, i) => i === index ? { ...stop, ...patch } : stop));
    }

    move(index, requested) {
        const position = closestPosition(this.stops, requested, index);
        if (position !== this.stops[index].position) this.editStop(index, { position });
    }

    addStop(requested) {
        if (this.stops.length >= MAX_GRADIENT_STOPS) return;
        const position = closestPosition(this.stops, requested ?? this.stops[this.selected].position + 32);
        const pixel = Math.round(position * (this.ramp.width - 1) / GRADIENT_SIZE) * 4;
        const color = "#" + Array.from(this.image.data.slice(pixel, pixel + 3),
            channel => channel.toString(16).padStart(2, "0")).join("");
        this.selected = this.stops.length;
        this.commit([...this.stops, { position, color }]);
    }

    removeStop() {
        if (this.stops.length <= 2) return;
        this.commit(this.stops.filter((_, i) => i !== this.selected));
    }

    repeatStops() {
        if (this.stops.length * 2 > MAX_GRADIENT_STOPS) return;
        const repeated = [];
        for (const offset of [0, GRADIENT_SIZE / 2]) {
            for (const stop of this.stops) {
                const position = closestPosition(repeated, Math.floor(stop.position / 2) + offset);
                repeated.push({ color: stop.color, position });
            }
        }
        this.commit(repeated);
    }
}
