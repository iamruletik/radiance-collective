import { Pane } from 'tweakpane'

const STORAGE_KEY = 'radiance-settings'

const MATERIALS = {
    'Matcap · Gold 0': 'matcap',
    'Powder Force · Absolute': 'powderAbsolute',
    'Powder Force · Absolute Soft': 'powderAbsoluteSoft',
    'Powder Force · Light Tube': 'powderLightTube',
    'Powder Force · Orange Haze': 'powderOrangeHaze',
    'Powder Force · Orange Peach': 'powderOrangePeach',
    'Powder Force · Green Haze': 'powderGreenHaze',
    'Powder Force · Green Haze Thin': 'powderGreenHazeThin',
    'Powder Force · Indigo Grain': 'powderIndigoGrain',
    'Powder Force · Pastel Diffusion': 'powderPastelDiffusion',
    'Powder Force · Liquid Glass': 'powderLiquidGlass',
    'Powder Force · Molten Glow': 'powderMoltenGlow',
    'Powder Force · Relative': 'powderRelative',
    'Powder Force · Plastic': 'powderPlastic'
}

const CAMERA_CONTROLS = {
    lens: { label: 'Lens', min: 12, max: 200, step: 1 },
    cameraHeight: { label: 'Camera Height', min: 10, max: 300, step: 1 },
    parallaxStrength: { label: 'Parallax Strength', min: 0, max: 20, step: 0.1 },
    parallaxSmoothing: { label: 'Parallax Smoothing', min: 0.1, max: 20, step: 0.1 }
}

const MESH_CONTROLS = {
    radius: { label: 'Radius', min: 1, max: 50, step: 0.5 },
    tube: { label: 'Tube', min: 0.1, max: 15, step: 0.1 },
    radialSegments: { label: 'Radial Segments', min: 3, max: 128, step: 1 },
    tubularSegments: { label: 'Tubular Segments', min: 3, max: 256, step: 1 }
}

const NUMERIC_CONTROLS = { stage: CAMERA_CONTROLS, halo: MESH_CONTROLS }

function editableSettings(source) {
    let editable = { stage: {}, halo: {} }
    for (let [section, controls] of Object.entries(NUMERIC_CONTROLS)) {
        for (let [key, { min, max }] of Object.entries(controls)) {
            let value = source?.[section]?.[key]
            if (Number.isFinite(value) && value >= min && value <= max) editable[section][key] = value
        }
    }
    if (Object.values(MATERIALS).includes(source?.halo?.material)) editable.halo.material = source.halo.material
    return editable
}

export default class Debug {
    constructor(settings) {
        this.settings = settings
        try { this.loadSettings(JSON.parse(localStorage.getItem(STORAGE_KEY))) } catch {}
    }

    setup(modules) {
        this.modules = modules
        this.pane = new Pane({ title: 'Radiance' })
        Object.assign(this.pane.element.parentElement.style, { position: 'fixed', zIndex: 10 })

        this.bind(this.pane, this.settings.halo, 'material', { label: 'Material', options: MATERIALS })
        let camera = this.pane.addFolder({ title: 'Camera', expanded: false })
        for (let [key, options] of Object.entries(CAMERA_CONTROLS)) this.bind(camera, this.settings.stage, key, options)
        let mesh = this.pane.addFolder({ title: 'Halo Mesh', expanded: false })
        for (let [key, options] of Object.entries(MESH_CONTROLS)) this.bind(mesh, this.settings.halo, key, options)

        let file = this.pane.addFolder({ title: 'Settings File', expanded: false })
        file.addButton({ title: 'Import' }).on('click', () => this.importFile())
        file.addButton({ title: 'Export' }).on('click', () => this.exportFile())
        this.pane.addButton({ title: 'Reset To Default' }).on('click', () => {
            localStorage.removeItem(STORAGE_KEY)
            location.reload()
        })
    }

    bind(parent, settings, key, options) {
        parent.addBinding(settings, key, options).on('change', ({ last }) => {
            if (last) this.apply()
        })
    }

    loadSettings(source) {
        let editable = editableSettings(source)
        Object.assign(this.settings.stage, editable.stage)
        Object.assign(this.settings.halo, editable.halo)
    }

    apply() {
        for (let module of Object.values(this.modules)) module.refresh()
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(editableSettings(this.settings))) } catch {}
    }

    exportFile() {
        let settings = JSON.stringify(editableSettings(this.settings), null, 2)
        let link = document.createElement('a')
        link.href = URL.createObjectURL(new Blob([settings], { type: 'application/json' }))
        link.download = 'settings.json'
        link.click()
        setTimeout(() => URL.revokeObjectURL(link.href)) //Safari cancels synchronous revocation
    }

    importFile() {
        let input = Object.assign(document.createElement('input'), { type: 'file', accept: '.json' })
        input.onchange = async () => {
            let file = input.files[0]
            if (!file) return
            try { this.loadSettings(JSON.parse(await file.text())) }
            catch (error) { return console.error('Invalid settings file', error) }
            this.pane.refresh()
            this.apply()
        }
        input.click()
    }

    destroy() {
        this.pane.dispose()
    }
}
