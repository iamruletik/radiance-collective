import { Pane } from "./Debug-DNJDspyL.js";
import GradientEditor from "./GradientEditor.js";
import { applyBackground, applyCamera, controlsForMaterial, fields, loadAppearance, prefersDarkPreview, settingsPath, validateMaterialSettings } from "./NimbusSettings.mjs";
import { applyProjectsPose } from "./ProjectsScene.js";
import { powderGradientPresets, powderPearlPresets, powderRosePresets, powderScalePresets } from "./PowderPresets.mjs";
import { editableScrollMetals, scrollMetalSettings, supportsScrollMetals } from "./ScrollMetals.js";

const glowFields = ["coreColor", "edgeColor", "glowColor", "falloff", "glowIntensity", "bloomStrength", "bloomRadius", "bloomThreshold"];
const shapeFields = ["haloScale", "radius", "tube", "radialSegments", "tubularSegments"];
const builtInPresets = {
    powderPearl: powderPearlPresets, powderRose: powderRosePresets, powderGradient: powderGradientPresets,
    powderScale: powderScalePresets,
};
const gradientEditorKeys = new Set([
    "gradientStops", "gradientViolet", "gradientAccent", "gradientAccentAmount",
    "flowYellow", "flowAmber", "flowRose", "flowArcs",
]);

export default class NimbusDebug {
    constructor(appearance, preview) {
        this.appearance = appearance;
        this.preview = preview;
    }

    setup(modules) {
        this.modules = modules;
        this.pane = new Pane({ title: "Radiance" });
        const container = this.pane.element.parentElement;
        Object.assign(container.style, {
            position: "fixed",
            zIndex: 10,
            width: "min(310px, calc(100vw - 16px))",
            maxHeight: "calc(100vh - 16px)",
            overflowY: "auto",
        });
        container.setAttribute("data-lenis-prevent", "");

        this.saveButton = this.pane.addButton({ title: "Save As Default" });
        this.saveButton.on("click", () => this.run(() => this.save()));
        this.resetButton = this.pane.addButton({ title: "Reset To Default" });
        this.resetButton.on("click", () => this.run(() => this.reset()));

        this.nimbusFolder = this.pane.addFolder({ title: "Nimbus" });
        this.addGroup(this.nimbusFolder, "material", ["preset"]);
        this.scrollMetalsBinding = this.nimbusFolder.addBinding(this.appearance.material, "scrollMetals", {
            label: fields.material.scrollMetals.label,
        });
        this.updateScrollMetalsControl();
        this.scrollMetalsBinding.on("change", () => {
            this.status.hidden = true;
            this.modules.nimbus.refresh();
        });
        const transition = this.nimbusFolder.addFolder({ title: "Scroll Transition" });
        this.addControls(transition, this.appearance.material, fields.material, ["scrollMetalDuration", "scrollMetalEasing"]);
        this.materialFolder = this.nimbusFolder.addFolder({ title: "Material Controls" });
        this.showMaterialControls();
        const geometry = this.nimbusFolder.addFolder({ title: "Geometry", expanded: false });
        this.addGroup(geometry, "geometry", shapeFields);
        this.addGroup(geometry.addFolder({ title: "Relief", expanded: false }), "geometry",
            Object.keys(fields.geometry).filter((key) => !shapeFields.includes(key)));
        const camera = this.pane.addFolder({ title: "Camera", expanded: false });
        this.addGroup(camera, "camera", ["lens", "autoFrame", "heroAngle", "maxPixelRatio"]);
        this.addCameraView(camera, "camera");
        const environment = this.pane.addFolder({ title: "Environment" });
        this.addGroup(environment, "environment", ["splitBackground"]);
        this.backgroundBinding = this.addGroup(environment, "environment", ["background"])[0];
        this.splitBackgroundBindings = this.addGroup(environment, "environment", ["heroBackground", "pageBackground"]);
        this.previewBinding = environment.addBinding(this.preview, "enabled", { label: "Dark Material Preview" });
        this.previewBinding.hidden = !prefersDarkPreview(this.appearance.material.preset);
        this.previewBinding.on("change", () => this.apply("environment"));
        this.updateBackgroundControls();
        const clients = this.pane.addFolder({ title: "Who we work with?", expanded: false });
        this.addGroup(clients, "clientsLook");
        const clientsControls = controlsForMaterial("force");
        const clientsFolders = new Map();
        for (const [key, { folder: title }] of Object.entries(clientsControls)) {
            if (!clientsFolders.has(title)) {
                clientsFolders.set(title, { folder: clients.addFolder({ title, expanded: false }), keys: [] });
            }
            clientsFolders.get(title).keys.push(key);
        }
        for (const { folder, keys } of clientsFolders.values()) {
            this.addControls(folder, this.appearance.clientsForce, clientsControls, keys, () => this.apply("clientsLook"));
        }

        const projects = this.pane.addFolder({ title: "Projects", expanded: false });
        this.addGroup(projects.addFolder({ title: "Title", expanded: false }), "projects", ["titleScale", "titleFade"]);
        const projectsCamera = projects.addFolder({ title: "Camera", expanded: false });
        this.addGroup(projectsCamera, "projects", ["lens"]);
        this.addGroup(projectsCamera, "projectsCamera", ["enabled"]);
        this.addCameraView(projectsCamera, "projectsCamera");
        this.addGroup(projects.addFolder({ title: "Halo", expanded: false }), "projects",
            ["haloScale", "haloX", "haloDepth", "haloScreenY", "haloAngle"]);
        this.addGroup(projects.addFolder({ title: "Selected Works", expanded: false }), "projects",
            ["engravingAlong", "engravingAround", "engravingSize", "engravingSelectedColor", "engravingWorksColor"]);
        this.addGroup(projects.addFolder({ title: "Transition", expanded: false }), "projects",
            ["movePixels", "moveEasing"]);
        this.addGroup(projects.addFolder({ title: "Cards", expanded: false }), "projects",
            ["cardsX", "cardsY", "cardsDepth", "cardWidth", "cardHeight", "enterEnd", "hoverScale"]);
        // Site loop: one dropdown picks which motion is being tuned; only its controls are shown.
        const loop = this.pane.addFolder({ title: "Site Loop", expanded: false });
        const loopEditing = { motion: "footer" };
        loop.addBinding(loopEditing, "motion", {
            label: "Tuning",
            options: { "Snap To Footer": "footer", "Snap To First Screen": "first", "Awards Title → Names": "awards", "Words Into Header": "logo" },
        });
        const loopFolders = {
            footer: loop.addFolder({ title: "Snap To Footer" }),
            first: loop.addFolder({ title: "Snap To First Screen" }),
            awards: loop.addFolder({ title: "Awards Title → Names" }),
            logo: loop.addFolder({ title: "Words Into Header" }),
        };
        this.addGroup(loopFolders.footer, "loop",
            ["footerEnabled", "footerEasing", "footerDuration", "footerCapture", "footerHold"]);
        this.addGroup(loopFolders.first, "loop",
            ["firstEnabled", "firstEasing", "firstDuration", "firstCapture", "firstHold"]);
        this.addGroup(loopFolders.awards, "loop",
            ["awardsEnabled", "awardsEasing", "awardsDuration", "awardsCapture", "awardsHold"]);
        this.addGroup(loopFolders.logo, "loop", ["logoEasing", "logoTrigger", "logoDuration", "logoTaglineLag"]);
        const showLoopFolder = () => {
            for (const [motion, folder] of Object.entries(loopFolders)) folder.hidden = motion !== loopEditing.motion;
        };
        loop.children[0].on("change", showLoopFolder);
        showLoopFolder();
        const awards = this.pane.addFolder({ title: "Awards Drum", expanded: false });
        this.addGroup(awards.addFolder({ title: "Camera & Lens", expanded: false }), "awards",
            ["drumY", "radius", "perspective", "lensBulge", "edgeFade"]);
        this.addGroup(awards.addFolder({ title: "Title Type", expanded: false }), "awards",
            ["titleSize", "titlePitch", "titleTracking", "titleOffset", "color"]);
        this.addGroup(awards.addFolder({ title: "Names Type", expanded: false }), "awards",
            ["nameSize", "namePitch", "nameTracking", "gap"]);
        this.addGroup(awards.addFolder({ title: "Gradient", expanded: false }), "awards",
            ["fadeMatchPage", "fadeColor", "fadeTop", "fadeTopLength", "fadeBottom", "fadeBottomLength"]);
        this.addGroup(awards.addFolder({ title: "Wreath", expanded: false }), "awards",
            ["wreathSize", "wreathSpacing", "wreathShiftX", "wreathShiftY"]);
        this.addGroup(awards.addFolder({ title: "Note Under Title", expanded: false }), "awards",
            ["noteHideOffset", "noteDuration", "noteStagger"]);
        this.addGroup(awards.addFolder({ title: "Wreath · Small (with title)", expanded: false }), "awards",
            ["branchSmallX", "branchSmallY", "branchSmallScale", "branchSmallAngle"]);
        this.addGroup(awards.addFolder({ title: "Wreath · Large (with names)", expanded: false }), "awards",
            ["branchX", "branchY", "branchScale", "branchAngle"]);
        this.addGroup(awards.addFolder({ title: "Scroll", expanded: false }), "awards",
            ["titleIn", "titleHold", "rollStart", "transitionLength", "namesLift", "rollEnd", "rollEasing"]);
        this.addGroup(this.pane.addFolder({ title: "Footer" }), "footer");

        this.status = document.createElement("div");
        this.status.setAttribute("role", "status");
        Object.assign(this.status.style, {
            padding: "6px 8px",
            background: "#29292d",
            color: "#fff",
            font: "12px system-ui",
        });
        this.status.hidden = true;
        container.append(this.status);
    }

    addCameraView(folder, group) {
        this.addGroup(folder.addFolder({ title: "Position", expanded: false }), group,
            ["cameraX", "cameraHeight", "cameraZ"]);
        this.addGroup(folder.addFolder({ title: "Look At", expanded: false }), group,
            ["targetX", "targetY", "targetZ", "cameraRoll"]);
        this.addGroup(folder.addFolder({ title: "Clipping", expanded: false }), group,
            ["nearClip", "farClip"]);
        this.addGroup(folder.addFolder({ title: "Parallax", expanded: false }), group,
            ["parallaxStrength", "parallaxSmoothing"]);
    }

    addGroup(folder, group, keys = Object.keys(fields[group])) {
        return this.addControls(folder, this.appearance[group], fields[group], keys, (key, last) => {
            if (group === "geometry" && key !== "haloScale" && !last) return;
            if (group === "environment" && key === "background" && this.preview.enabled) {
                this.preview.enabled = false;
                this.previewBinding.refresh();
            }
            this.apply(group, key);
        });
    }

    addControls(folder, values, controls, keys, onChange) {
        return keys.map(key => {
            const { initial, folder: _folder, ...options } = controls[key];
            const binding = folder.addBinding(values, key, options);
            binding.on("change", ({ last }) => {
                this.status.hidden = true;
                onChange?.(key, last);
            });
            return binding;
        });
    }

    updateScrollMetalsControl() {
        // Scroll Metals only drives presets with copper and silver variants.
        this.scrollMetalsBinding.disabled = !supportsScrollMetals(this.appearance.material.preset);
    }

    updateBackgroundControls() {
        const split = this.appearance.environment.splitBackground;
        this.backgroundBinding.hidden = split;
        for (const binding of this.splitBackgroundBindings) binding.hidden = !split;
        this.previewBinding.disabled = split;
    }

    showMaterialControls() {
        const preset = this.appearance.material.preset;
        if (preset === this.visiblePreset) return;
        this.visiblePreset = preset;
        const expanded = new Map((this.controlFolders ?? []).map(folder => [folder.title, folder.expanded]));
        for (const folder of this.controlFolders ?? []) folder.dispose();
        this.controlFolders = [];
        this.gradientEditor = null;
        const values = this.appearance.materials[preset];
        const controls = controlsForMaterial(preset);
        const hasGradientEditor = preset === "powderGradient";
        const keys = Object.keys(controls).filter(key => !hasGradientEditor || !gradientEditorKeys.has(key));
        const refresh = () => {
            this.modules.nimbus.refresh();
            this.gradientEditor?.refresh();
            this.refreshScrollLookControls();
        };
        const grouped = keys.some(key => controls[key].folder);
        if (grouped) {
            // Presets with many controls name their own folders.
            const folders = new Map();
            if (hasGradientEditor) folders.set("Gradient Map", []);
            for (const key of keys) {
                const title = controls[key].folder;
                if (!folders.has(title)) folders.set(title, []);
                folders.get(title).push(key);
            }
            for (const [title, folderKeys] of folders) {
                const folder = this.materialFolder.addFolder({ title, expanded: expanded.get(title) ?? false });
                this.controlFolders.push(folder);
                this.addControls(folder, values, controls, folderKeys, refresh);
                if (hasGradientEditor && title === "Gradient Map") {
                    this.gradientEditor = new GradientEditor(values, () => {
                        this.status.hidden = true;
                        this.modules.nimbus.refresh();
                    });
                    folder.element.querySelector(".tp-fldv_c").prepend(this.gradientEditor.element);
                }
            }
            this.addMaterialPresets(preset, values, refresh, expanded.get("My Presets") ?? false);
            this.showScrollLookControls(preset, controls, keys, "");
            return;
        }
        this.glowFolder = this.materialFolder.addFolder({ title: "Glow & Bloom", expanded: expanded.get("Glow & Bloom") ?? false });
        const surfaceTitle = {
            liquid: "Alloy & Flow",
            inner: "Surface & Light",
            directed: "Surface & Light",
            air: "Light & Edge",
        };
        const title = surfaceTitle[preset] ?? "Surface & Reflections";
        this.surfaceFolder = this.materialFolder.addFolder({
            title,
            expanded: expanded.get(title) ?? false,
        });
        this.controlFolders.push(this.glowFolder, this.surfaceFolder);
        this.addControls(this.glowFolder, values, controls, keys.filter((key) => glowFields.includes(key)), refresh);
        this.addControls(this.surfaceFolder, values, controls, keys.filter((key) => !glowFields.includes(key)), refresh);
        this.addMaterialPresets(preset, values, refresh, expanded.get("My Presets") ?? false);
        this.showScrollLookControls(preset, controls, keys, title);
    }

    addMaterialPresets(preset, values, refresh, expanded) {
        const folder = this.materialFolder.addFolder({ title: "My Presets", expanded });
        this.controlFolders.push(folder);
        const form = { name: "", selected: "" };
        const storageKey = preset === "field" ? "radiance.field-presets" : `radiance.material-presets.${preset}`;
        const builtIn = new Map(Object.entries(builtInPresets[preset] ?? {})
            .map(([name, settings]) => [name, validateMaterialSettings(preset, settings)]));
        const readSaved = () => {
            const presets = new Map();
            try {
                const entries = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
                for (const [name, settings] of entries) {
                    if (typeof name !== "string" || !name) continue;
                    try {
                        presets.set(name, validateMaterialSettings(preset, settings));
                    } catch {
                        // Older or invalid entries do not stop the rest of the list from loading.
                    }
                }
            } catch {
                // The live controls are still available when browser storage is unavailable.
            }
            return presets;
        };
        let saved = readSaved();
        folder.addBinding(form, "name", { label: "Preset Name" });
        const save = folder.addButton({ title: "Save Preset" });
        let select;
        const showList = () => {
            select?.dispose();
            form.selected = "";
            const available = new Map([...saved, ...Array.from(builtIn).filter(([name]) => !saved.has(name))]);
            select = folder.addBinding(form, "selected", {
                label: "Load Preset",
                options: [{ text: "Choose…", value: "" },
                    ...Array.from(available.keys(), name => ({ text: name, value: name }))],
            });
            select.disabled = available.size === 0;
            select.on("change", ({ value }) => {
                if (!available.has(value)) return;
                Object.assign(values, available.get(value));
                refresh();
                form.selected = "";
                this.pane.refresh();
            });
        };
        save.on("click", () => this.run(() => {
            const name = form.name.trim();
            if (!name) return "Enter a preset name";
            const next = readSaved().set(name, validateMaterialSettings(preset, values));
            localStorage.setItem(storageKey, JSON.stringify([...next]));
            saved = next;
            showList();
            return `Saved preset “${name}” in this browser`;
        }));
        showList();
    }

    showScrollLookControls(preset, controls, keys, surfaceTitle) {
        this.scrollLookFolder?.dispose();
        this.scrollLookFolder = null;
        this.scrollLookViews = [];
        if (!supportsScrollMetals(preset)) return;
        this.scrollLookFolder = this.nimbusFolder.addFolder({ title: "Scroll Variants", expanded: false });
        for (const metal of editableScrollMetals) {
            const values = scrollMetalSettings(this.appearance, preset, metal);
            const title = metal === "copper" ? "Copper" : "Gold";
            const folder = this.scrollLookFolder.addFolder({ title, expanded: false });
            const glow = folder.addFolder({ title: "Glow & Bloom", expanded: false });
            const surface = folder.addFolder({ title: surfaceTitle, expanded: false });
            const edit = key => {
                this.appearance.scrollLooks[preset][metal][key] = values[key];
                this.modules.nimbus.refresh();
            };
            this.addControls(glow, values, controls, keys.filter(key => glowFields.includes(key)), edit);
            this.addControls(surface, values, controls, keys.filter(key => !glowFields.includes(key)), edit);
            this.scrollLookViews.push({ metal, values, folder });
        }
    }

    refreshScrollLookControls() {
        const { preset } = this.appearance.material;
        for (const { metal, values, folder } of this.scrollLookViews) {
            Object.assign(values, scrollMetalSettings(this.appearance, preset, metal));
            folder.refresh();
        }
    }

    apply(group, key) {
        const { stage, nimbus, halo, haloTimeline, projects, footer } = this.modules;
        switch (group) {
            case "material":
                this.showMaterialControls();
                this.gradientEditor?.refresh();
                this.previewBinding.hidden = !prefersDarkPreview(this.appearance.material.preset);
                this.updateScrollMetalsControl();
                applyBackground(this.appearance, this.preview);
                footer.refresh();
                nimbus.refresh();
                break;
            case "geometry": {
                const geometry = this.appearance.geometry;
                haloTimeline.settings.scale = geometry.haloScale;
                if (key === "haloScale") break;
                if (geometry.tube >= geometry.radius) {
                    geometry.tube = Math.floor((geometry.radius - 0.05) * 20) / 20;
                    this.pane.refresh();
                }
                const dimensionsChanged = geometry.radius !== halo.settings.radius || geometry.tube !== halo.settings.tube;
                Object.assign(halo.settings, geometry);
                halo.refresh();
                haloTimeline.refresh();
                if (dimensionsChanged) projects.refresh();
                nimbus.refresh();
                break;
            }
            case "environment":
                this.updateBackgroundControls();
                applyBackground(this.appearance, this.preview);
                footer.refresh();
                nimbus.refresh();
                break;
            case "clientsLook":
                haloTimeline.settings.poses.clients.distance = this.appearance.clientsLook.haloDistance / 100;
                haloTimeline.anchorPoses();
                if (key !== "haloDistance") nimbus.refresh();
                break;
            case "projects":
                if (key === "movePixels") {
                    haloTimeline.refresh();
                    break;
                }
                if (key === "moveEasing") break;
                applyProjectsPose(haloTimeline.settings.poses.projects, this.appearance.projects);
                projects.refresh();
                if (!key) haloTimeline.refresh();
                break;
            case "footer":
                footer.refresh();
                break;
            case "awards":
                this.modules.storyboard?.refresh();
                break;
            case "loop":
                // Snaps read their settings when they start; the header words redraw on the next frame.
                if (this.modules.loop) this.modules.loop.logoKey = null;
                break;
            case "camera": {
                const pixelRatioChanged = stage.settings.maxPixelRatio !== this.appearance.camera.maxPixelRatio;
                applyCamera(this.appearance.camera, stage.settings, haloTimeline.settings.poses.rest);
                if (pixelRatioChanged) stage.refresh();
                else haloTimeline.refresh();
                break;
            }
        }
    }

    async run(action) {
        this.saveButton.disabled = true;
        this.resetButton.disabled = true;
        this.status.hidden = false;
        try {
            this.status.textContent = await action();
        } catch (error) {
            this.status.textContent = error.message;
        } finally {
            this.status.hidden = false;
            this.saveButton.disabled = false;
            this.resetButton.disabled = false;
        }
    }

    async save() {
        this.status.textContent = "Saving…";
        const response = await fetch(settingsPath, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(this.appearance),
        });
        if (!response.ok) {
            if (response.status === 404 || response.status === 405) {
                throw new Error("Run node server.mjs to save defaults.");
            }
            throw new Error(await response.text());
        }
        return "Saved as default";
    }

    async reset() {
        this.status.textContent = "Loading defaults…";
        const saved = await loadAppearance();
        this.appearance.scrollLooks = saved.scrollLooks;
        Object.assign(this.appearance.clientsForce, saved.clientsForce);
        for (const [preset, settings] of Object.entries(saved.materials)) {
            Object.assign(this.appearance.materials[preset], settings);
        }
        for (const group of Object.keys(fields)) {
            Object.assign(this.appearance[group], saved[group]);
            this.apply(group);
        }
        this.refreshScrollLookControls();
        this.pane.refresh();
        return "Restored saved defaults";
    }
}
