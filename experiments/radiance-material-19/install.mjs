import { createHash, randomUUID } from "node:crypto";
import { access, readFile, readdir, rename, unlink, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

const presets = {
    absolute: "01-absolute.json",
    relative: "02-relative.json",
};
const material = "powderScale";
const [target, mode, check] = process.argv.slice(2);
const readPackage = async name => readFile(new URL(name, import.meta.url), "utf8");
const parsePackage = async name => JSON.parse(await readPackage(name));
const digest = data => createHash("sha256").update(data).digest("hex");

async function prepare(root, mode) {
    const sourceFiles = await readdir(new URL("./source/", import.meta.url));
    await Promise.all(sourceFiles.map(name => access(join(root, "assets", name))));
    const bundles = await parsePackage("./runtime-bundles.json");
    for (const [file, hash] of Object.entries(bundles)) {
        if (digest(await readFile(join(root, "assets", file))) !== hash) {
            throw new Error("The target uses a different bundle: " + file);
        }
    }

    const index = await readFile(join(root, "index.html"), "utf8");
    if (!index.includes("/assets/main-Bx0QVtP8.js")) {
        throw new Error("The target does not load the supported Radiance entry point.");
    }

    const originals = new Map();
    const updated = new Map();
    const changes = await parsePackage("./changes.json");
    for (const [file, rules] of Object.entries(changes)) {
        const path = join(root, file);
        const original = await readFile(path, "utf8");
        let contents = original;
        for (const { before, after } of rules) {
            if (contents.includes(after)) continue;
            const position = contents.indexOf(before);
            if (position === -1 || contents.indexOf(before, position + before.length) !== -1) {
                throw new Error(file + " has changed. Merge the corresponding rule from changes.json into this build.");
            }
            contents = contents.slice(0, position) + after + contents.slice(position + before.length);
        }
        if (contents !== original) {
            originals.set(path, original);
            updated.set(path, contents);
        }
    }

    const defaultsPath = join(root, "nimbus-defaults.json");
    const original = await readFile(defaultsPath, "utf8");
    const appearance = JSON.parse(original);
    if (!appearance.material?.preset || !appearance.materials?.powderRose) {
        throw new Error("nimbus-defaults.json must contain the Radiance scene settings with material 16.");
    }
    const preset = await parsePackage("./presets/" + presets[mode]);
    if (appearance.material.preset !== material ||
        JSON.stringify(appearance.materials[material]) !== JSON.stringify(preset)) {
        appearance.material.preset = material;
        appearance.materials[material] = preset;
        originals.set(defaultsPath, original);
        updated.set(defaultsPath, JSON.stringify(appearance, null, 2) + "\n");
    }
    return { originals, updated };
}

async function install({ originals, updated }) {
    const staged = new Map();
    const applied = [];
    try {
        for (const [path, contents] of updated) {
            const temporary = path + ".tmp-" + randomUUID();
            staged.set(path, temporary);
            await writeFile(temporary, contents, { flag: "wx" });
        }
        for (const [path, temporary] of staged) {
            await rename(temporary, path);
            applied.push(path);
        }
    } catch (error) {
        for (const path of applied.reverse()) await writeFile(path, originals.get(path));
        throw error;
    } finally {
        await Promise.allSettled([...staged.values()].map(temporary => unlink(temporary)));
    }
}

try {
    if (!target || !Object.hasOwn(presets, mode) || (check && check !== "--check") || process.argv.length > 5) {
        throw new Error("Usage: node install.mjs /path/to/build absolute|relative [--check]");
    }
    const plan = await prepare(resolve(target), mode);
    if (!check) await install(plan);
    console.log(check ? "Compatible" : "Ready to deploy", "|", mode, "|", plan.updated.size, "files");
} catch (error) {
    console.error(error.message);
    process.exitCode = 1;
}
