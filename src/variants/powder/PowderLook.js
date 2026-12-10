import { Color, CustomBlending, Matrix4, OneFactor, OneMinusSrcAlphaFactor, Vector2, Vector3 } from 'three/webgpu'
import { color, cos, float, floor, fract, fwidth, mix, modelViewMatrix, mx_noise_float, normalView, normalViewGeometry, pass, positionLocal, positionView, positionViewDirection, screenCoordinate, sin, smoothstep, time, uniform, vec2, vec3, vec4 } from 'three/tsl'
import BloomNode from 'three/addons/tsl/display/BloomNode.js'
import { lensToFov } from '../../core/Stage.js'
import absolute from './preset.json' with { type: 'json' }
import { MATERIALS } from './materials.js'
import FrostedSurface from './FrostedSurface.js'
import GlassSurface from './GlassSurface.js'
import HaloPostEffects from './HaloPostEffects.js'
import PowderForceSurface from './PowderForceSurface.js'
import SmoothHaloShadow from './SmoothHaloShadow.js'
import PastelFur from './PastelFur.js'

const HALO_LAYER = 1
const POWDER_REVEAL_COLOR = '#ffd395'
const MATERIAL_CYCLE_SECONDS = 2.5
const MATERIAL_ORDER = Object.values(MATERIALS)
const SWEEP_START = 0.12
const MAX_CACHED_SHADERS = 48
const MAX_SWEEP_FRAME_SECONDS = 1 / 24
const GREEN_HAZE_PRESET = {
    ...absolute,
    greenHaze: true,
    relativeEffects: true,
    revealColor: '#adff63',
    hoverBloomRadius: 195.75,
    hoverBloomBoost: 1.65,
    hoverMetalRadius: 129.6,
    hoverMetalSoftness: 0.78,
    hoverWhiteRadius: 74.25,
    cursorGasRadius: 55,
    cursorGasTurbulence: 0,
    cursorGasSpeed: 0,
    bloomThreshold: 0.24,
    haloShadowColor: '#8af139',
    haloShadowOpacity: 0.36,
    haloShadowSoftness: 10,
    metalSky: '#b8f476',
    metalMid: '#45b83a',
    metalGround: '#146925',
    metalBlushColor: '#5bb441',
    shellBodyColor: '#aafa65',
    shellDeepColor: '#21892f',
    shellInnerColor: '#8ce74f',
    shellGhostColor: '#47c839',
    shellSheenColor: '#d0ff9b'
}
const PRESETS = {
    powderOrangePeach: {
        ...absolute,
        orangePeach: true,
        relativeEffects: true,
        revealColor: '#ffac74',
        bloomStrength: 0,
        bloomThreshold: 0.35,
        haloShadowColor: '#7da4c8',
        haloShadowOpacity: 0.26,
        haloShadowSoftness: 12,
        haloShadowY: 8
    },
    powderGreenHaze: GREEN_HAZE_PRESET,
    powderIndigoGrain: {
        ...absolute,
        indigoGrain: true,
        revealColor: '#909090',
        shellHoverAmount: 0,
        hoverBloomBoost: 0.52,
        hoverBloomRadius: 135,
        hoverBloomSpill: 0,
        bloomThreshold: 0.22,
        cursorGasRadius: 140,
        cursorGasPush: 0,
        cursorGasTurbulence: 0,
        cursorGasSpeed: 0,
        hoverBlur: 35,
        hoverWash: 0.12,
        hoverWashColor: '#dddddd',
        hoverShadowColor: '#393939',
        hoverShadowOpacity: 0.17,
        hoverShadowY: 7,
        halftoneSize: 3.5,
        haloShadowColor: '#535353',
        haloShadowOpacity: 0.16,
        haloShadowSoftness: 9
    },
    powderPastelDiffusion: {
        ...absolute,
        pastelDiffusion: true,
        revealColor: '#e6e6e6',
        lightBackgroundContrast: 0,
        bloomStrength: 0.045,
        bloomThreshold: 0.38,
        hoverBloomBoost: 0.42,
        hoverBloomRadius: 238,
        hoverMetalRadius: 154,
        hoverMetalSoftness: 0.9,
        hoverBloomSpill: 0,
        cursorGas: false,
        shellHoverAmount: 0.38,
        shellBodyColor: '#f2f2f2',
        shellDeepColor: '#999999',
        shellInnerColor: '#d8d8d8',
        shellGhostColor: '#bbbbbb',
        shellSheenColor: '#e8e8e8',
        haloShadowColor: '#929292',
        haloShadowOpacity: 0.12,
        haloShadowSoftness: 14
    },
    powderRelative: {
        ...absolute,
        relativeEffects: true,
        soft: true,
        hoverWhiteRadius: 65,
        hoverBloomThreshold: 0.28,
        revealColor: '#ffe4b4'
    },

}

const PEACH_TOP_COLOR = '#f34d0f'
const PEACH_MIDDLE_COLOR = '#ff923c'
const PEACH_BOTTOM_COLOR = '#ffd3bd'
const PEACH_UPPER_TRANSITION = [0.15, 0.58]
const PEACH_LOWER_TRANSITION = [0.42, 0.94]
const PEACH_EDGE_FEATHER = 0.16
const GREEN_CORE_COLOR = '#073917'
const GREEN_BODY_COLOR = '#239f20'
const GREEN_EDGE_COLOR = '#9af64d'
const GREEN_EDGE_FEATHER = 0.34
const GREEN_BODY_TRANSITION = [0.08, 0.68]
const GREEN_EDGE_TRANSITION = [0.26, 0.9]
const GREEN_LOWER_LIGHT = 0.3
const GREEN_GRAIN_AMOUNT = 0.035
const INDIGO_CORE_COLOR = '#151515'
const INDIGO_BODY_COLOR = '#323232'
const INDIGO_CYAN_COLOR = '#646464'
const INDIGO_VIOLET_COLOR = '#464646'
const INDIGO_EDGE_FEATHER = 0.22
const PASTEL_BLUE = '#777777'
const PASTEL_LAVENDER = '#a2a2a2'
const PASTEL_YELLOW = '#e8e8e8'
const PASTEL_CORAL = '#bdbdbd'
const PASTEL_MILK = '#f2f2f2'
const PASTEL_GLOW_CENTER = vec2(0.53, 0.36)
const PASTEL_GLOW_SPREAD = vec2(1.35, 2.1)
const PASTEL_GLOW_DRIFT = vec2(0.23, 0.15)
const PASTEL_GLOW_DRIFT_RATE = 0.42
const PASTEL_GLOW_VERTICAL_RATE = 0.73
const PASTEL_EDGE_FEATHER = 0.22
const PASTEL_GRAIN_SCALE = 150
const PASTEL_GRAIN_AMOUNT = 0.026
function verticalPosition(radius, tube) {
    let center = modelViewMatrix.mul(vec4(0, 0, 0, 1)).y
    let ringX = modelViewMatrix.mul(vec4(1, 0, 0, 0)).y
    let ringY = modelViewMatrix.mul(vec4(0, 1, 0, 0)).y
    let ringZ = modelViewMatrix.mul(vec4(0, 0, 1, 0)).y
    let halfHeight = vec2(ringX, ringY).length().mul(radius).add(vec3(ringX, ringY, ringZ).length().mul(tube))
    return center.sub(positionView.y).div(halfHeight.max(0.0001)).mul(0.5).add(0.5)
}

class PowderBloom extends BloomNode {
    setSize(width, height) {
        super.setSize(width, height)
        // Scale the blur taps without resizing the mip chain during scroll.
        for (let material of this._separableBlurMaterials) material.invSize.value.multiplyScalar(this.effectScale.value)
    }
}

export default class PowderLook {
    constructor(stage, halo, timeline, settings) {
        this.stage = stage
        this.halo = halo
        this.timeline = timeline
        this.settings = settings
        this.effectScale = uniform(1)
        this.revealColor = uniform(new Color())
        this.backdropBloom = uniform(0)
        this.separateShadow = uniform(1)
        this.premultipliedSurface = uniform(0)
        this.cameraCenter = new Vector3()
        this.sweeps = []
        this.shaderCache = new Map()
        this.viewToHalo = uniform(new Matrix4())
        this.clickHalo = this.clickHalo.bind(this)
        this.pageColor = new Color()
    }

    setup() {
        this.refresh()
        window.addEventListener('click', this.clickHalo)
    }

    clickHalo(event) {
        if (this.halo.sliderSweep.value < 1 || !this.halo.mesh.visible ||
            event.target.closest?.('button, a, input, select, textarea, dialog, [data-lenis-prevent], .tp-dfwv')) return
        let { left, top, width, height } = this.stage.canvas.getBoundingClientRect()
        let { raycaster, ndc } = this.effects
        ndc.set((event.clientX - left) / width * 2 - 1, 1 - (event.clientY - top) / height * 2)
        this.stage.camera.updateMatrixWorld()
        this.halo.mesh.updateWorldMatrix(true, false)
        raycaster.setFromCamera(ndc, this.stage.camera)
        let hit = raycaster.intersectObject(this.halo.mesh, false)[0]
        if (!hit) return
        let local = this.halo.mesh.worldToLocal(hit.point)
        let index = MATERIAL_ORDER.indexOf(this.currentMaterial)
        this.selectMaterial(MATERIAL_ORDER[(index + 1) % MATERIAL_ORDER.length], Math.atan2(local.y, local.x))
    }

    selectMaterial(material, angle = 0) {
        if (material === this.currentMaterial || !Object.hasOwn(PRESETS, material)) return
        // Give a second click on the same spot its own visible front.
        let last = this.sweeps.at(-1)
        if (last && Math.cos(angle - last.angle) > 0.9) angle += Math.PI
        this.sweeps.push({ material, angle, elapsed: 0, progress: SWEEP_START })
        this.settings.material = material
        this.refresh(true)
        this.onSelection?.()
    }

    refresh(cycling = false) {
        if (!cycling) {
            this.sweeps.length = 0
            this.baseMaterial = this.settings.material
        }
        let preset = Object.hasOwn(PRESETS, this.settings.material) ? PRESETS[this.settings.material] : null
        if (!preset) {
            this.destroy()
            return
        }
        this.currentMaterial = this.settings.material
        if (!this.effects) this.activate()
        if (!this.finishes) this.setupFinishes()
        let finish = this.finishes.get(this.currentMaterial)
        this.preset = finish.preset
        this.surface = finish.controller
        if (!cycling) {
            for (let entry of this.finishes.values()) entry.controller.refresh(entry.preset, this.halo.settings)
            this.pastelFur.refresh(this.halo.settings)
        }
        this.visibleMaterials = new Set([this.baseMaterial, ...this.sweeps.map(sweep => sweep.material)])
        this.shaders = this.shadersFor(this.baseMaterial, this.sweeps.map(sweep => sweep.material))
        this.halo.mesh.material = this.shaders.material
        this.pastelFur.mesh.visible = !!this.shaders.fur
        if (this.shaders.fur) this.pastelFur.mesh.material = this.shaders.fur
        this.effects.indigoOutput = this.shaders.grain
        this.sweeps.forEach((sweep, index) => {
            let slot = this.shaders.slots[index]
            slot.direction.value.set(Math.cos(sweep.angle), Math.sin(sweep.angle))
            slot.progress.value = sweep.progress
        })
        this.shadow.refresh(preset)
        this.shadow.opacity.value = preset.haloShadowOpacity
        let featheredEdge = preset.orangePeach || preset.greenHaze || preset.indigoGrain || preset.pastelDiffusion
        this.separateShadow.value = featheredEdge ? 0 : 1
        this.premultipliedSurface.value = featheredEdge ? 1 : 0
        let hasGrain = this.visibleMaterials.has('powderIndigoGrain')
        let grain = PRESETS.powderIndigoGrain
        this.effects.refresh(hasGrain ? { ...preset, indigoGrain: true, halftoneSize: grain.halftoneSize, hoverBlur: grain.hoverBlur } : preset)
        this.effects.baseBloom.value = preset.bloomStrength
        this.bloom.radius.value = preset.bloomRadius
        this.bloom.threshold.value = preset.bloomThreshold
        this.bloom.smoothWidth.value = preset.bloomSoftKnee

        this.revealColor.value.set(preset.revealColor ?? POWDER_REVEAL_COLOR)
    }

    setupFinishes() {
        let controllers = {
            powderOrangePeach: this.createOrangePeachSurface(),
            powderRelative: new PowderForceSurface(new GlassSurface(null, new FrostedSurface(), this.effectScale), null, false),
            powderGreenHaze: this.createGreenHazeSurface(),
            powderIndigoGrain: this.createIndigoGrainSurface(),
            powderPastelDiffusion: this.createPastelDiffusionSurface()
        }
        let background = getComputedStyle(document.body).backgroundColor
        this.pageColor.setStyle(background === 'rgba(0, 0, 0, 0)' ? getComputedStyle(document.documentElement).backgroundColor : background)
        let luminance = this.pageColor.r * 0.2126 + this.pageColor.g * 0.7152 + this.pageColor.b * 0.0722
        this.backdropBloom.value = 1 - luminance
        this.finishes = new Map(MATERIAL_ORDER.map(id => {
            let preset = { ...PRESETS[id] }
            preset.reflectionStrength = this.settings.glassReflection ?? preset.reflectionStrength
            preset.metalAmount = preset.indigoGrain || preset.pastelDiffusion ? 0 : this.settings.metalness ?? preset.metalAmount
            preset.roughness = this.settings.frost ?? preset.roughness
            preset.refractionScale = this.settings.refractionScale ?? 1
            let controller = controllers[id]
            let surface = controller.refresh(preset, this.halo.settings)
            let exposure = (1 - luminance * preset.lightBackgroundContrast * 0.65) * (preset.exposure ?? 1)
            let tint = surface.color.mul(exposure)
            if (preset.soft) tint = tint.add(surface.backdrop)
            if (preset.pastelDiffusion) this.pastelFur = new PastelFur(this.halo, surface.color, controller, HALO_LAYER)
            return [id, { controller, preset, tint, opacity: surface.opacity }]
        }))
    }

    front(sweep, point = positionLocal) {
        let cosine = sweep.direction.x
        let sine = sweep.direction.y
        let rotated = vec3(point.x.mul(cosine).add(point.y.mul(sine)), point.y.mul(cosine).sub(point.x.mul(sine)), point.z)
        return this.halo.sweep(sweep.progress, rotated)
    }

    shadersFor(baseId, destinations) {
        let key = [baseId, ...destinations].join('/')
        let cached = this.shaderCache.get(key)
        if (cached) {
            this.shaderCache.delete(key)
            this.shaderCache.set(key, cached)
            return cached
        }
        let material = this.halo.material.clone()
        let { reveal, materialSweep, sliderInk } = this.halo
        let base = this.finishes.get(baseId)
        let slots = destinations.map(material => ({
            material, direction: uniform(new Vector2(1, 0)), progress: uniform(SWEEP_START)
        }))
        let coverage = (id, point) => {
            let weight = float(baseId === id ? 1 : 0)
            for (let slot of slots) weight = mix(weight, slot.material === id ? 1 : 0, this.front(slot, point).covered)
            return weight
        }
        let includes = id => baseId === id || destinations.includes(id)
        let tint = base.tint
        let opacity = base.opacity
        for (let sweep of slots) {
            let finish = this.finishes.get(sweep.material)
            let { covered, edge } = this.front(sweep)
            let glow = color(finish.preset.revealColor ?? POWDER_REVEAL_COLOR).mul(reveal.edgeIntensity)
            tint = mix(tint, finish.tint, covered).add(glow.mul(edge))
            opacity = mix(opacity, finish.opacity, covered)
        }
        if (this.halo.reliefTexture) this.halo.setupRelief(material, includes('powderGreenHaze') ? coverage('powderGreenHaze') : null)
        let swept = tint.mul(materialSweep.covered).add(this.revealColor.mul(reveal.edgeIntensity).mul(materialSweep.edge))
        material.colorNode = vec3(0)
        material.emissiveNode = mix(swept, vec3(1), sliderInk)
        material.opacityNode = mix(1, opacity, materialSweep.covered)
        material.transparent = true
        let fur = includes('powderPastelDiffusion')
            ? this.pastelFur.materialWithCoverage(root => coverage('powderPastelDiffusion', root)) : null
        let grain = includes('powderIndigoGrain') ? this.effects.buildGrainOutput(viewPosition =>
            coverage('powderIndigoGrain', this.viewToHalo.mul(vec4(viewPosition, 1)).xyz)) : null
        let shaders = { material, slots, fur, grain }
        this.shaderCache.set(key, shaders)
        if (this.shaderCache.size > MAX_CACHED_SHADERS) {
            let oldest = this.shaderCache.keys().next().value
            this.disposeShaders(this.shaderCache.get(oldest))
            this.shaderCache.delete(oldest)
        }
        return shaders
    }

    disposeShaders(shaders) {
        shaders.material.dispose()
        shaders.fur?.dispose()
        shaders.grain?.material.dispose()
    }

    async warmTransitions() {
        await this.halo.loaded
        // The initial preview can render before the slider relief texture is ready.
        for (let shaders of this.shaderCache.values()) this.disposeShaders(shaders)
        this.shaderCache.clear()
        this.refresh(true)
        let { renderer, camera, scene } = this.stage
        for (let index = 0; index < MATERIAL_ORDER.length; index++) {
            let base = MATERIAL_ORDER[index]
            let destinations = []
            for (let depth = 0; depth <= 2; depth++) {
                let shaders = this.shadersFor(base, destinations)
                let mesh = this.halo.mesh
                let fur = this.pastelFur.mesh
                let previousTarget = renderer.getRenderTarget()
                let previousLayers = camera.layers.mask
                let previousMaterial = mesh.material
                let previousFur = fur.material
                let previousVisibility = fur.visible
                let compilation
                try {
                    mesh.material = shaders.material
                    fur.visible = !!shaders.fur
                    if (shaders.fur) fur.material = shaders.fur
                    camera.layers.set(HALO_LAYER)
                    renderer.setRenderTarget(this.haloPass.renderTarget)
                    compilation = renderer.compileAsync(mesh, camera, scene)
                } finally {
                    renderer.setRenderTarget(previousTarget)
                    camera.layers.mask = previousLayers
                    mesh.material = previousMaterial
                    fur.material = previousFur
                    fur.visible = previousVisibility
                }
                await compilation
                if (shaders.grain) {
                    // QuadMesh installs its fullscreen vertex shader only inside render().
                    let fullscreenVertex
                    shaders.grain.render({ render: quad => { fullscreenVertex = quad.material.vertexNode } })
                    shaders.grain.material.vertexNode = fullscreenVertex
                    await renderer.compileAsync(shaders.grain, shaders.grain.camera)
                }
                destinations.push(MATERIAL_ORDER[(index + depth + 1) % MATERIAL_ORDER.length])
            }
        }
    }

    createOrangePeachSurface() {
        let radius = uniform(1)
        let tube = uniform(1)
        let down = verticalPosition(radius, tube)
        let upper = mix(color(PEACH_TOP_COLOR), color(PEACH_MIDDLE_COLOR), smoothstep(...PEACH_UPPER_TRANSITION, down))
        let surfaceColor = mix(upper, color(PEACH_BOTTOM_COLOR), smoothstep(...PEACH_LOWER_TRANSITION, down))
        let facing = normalView.dot(positionViewDirection).abs()
        let finish = {
            color: surfaceColor,
            backdrop: vec3(0),
            opacity: smoothstep(0, PEACH_EDGE_FEATHER, facing)
        }
        return new PowderForceSurface({
            refresh(settings, geometry) {
                radius.value = geometry.radius
                tube.value = geometry.tube
                return finish
            }
        })
    }

    createGreenHazeSurface() {
        let radius = uniform(1)
        let tube = uniform(1)
        let facing = normalView.dot(positionViewDirection).abs().saturate()
        let lowerLight = verticalPosition(radius, tube).saturate().mul(GREEN_LOWER_LIGHT)
        let haze = facing.oneMinus().add(lowerLight)
        let body = mix(color(GREEN_CORE_COLOR), color(GREEN_BODY_COLOR), smoothstep(...GREEN_BODY_TRANSITION, haze))
        let edge = smoothstep(...GREEN_EDGE_TRANSITION, haze)
        // Pixel-stable grain keeps the gradient textured while the ring moves.
        let grain = fract(fract(floor(screenCoordinate.xy).dot(vec2(0.06711056, 0.00583715))).mul(52.9829189))
        let surfaceColor = mix(body, color(GREEN_EDGE_COLOR), edge).mul(grain.sub(0.5).mul(GREEN_GRAIN_AMOUNT).add(1))
        let silhouetteFacing = normalViewGeometry.dot(positionViewDirection).abs()
        let finish = { color: surfaceColor, backdrop: vec3(0), opacity: smoothstep(0, GREEN_EDGE_FEATHER, silhouetteFacing) }
        return new PowderForceSurface({
            refresh(settings, geometry) {
                radius.value = geometry.radius
                tube.value = geometry.tube
                return finish
            }
        }, null, false)
    }

    createIndigoGrainSurface() {
        let facing = normalViewGeometry.dot(positionViewDirection).abs().saturate()
        let rim = facing.oneMinus()
        let edgeHue = smoothstep(-0.6, 0.6, normalViewGeometry.y)
        let edge = mix(color(INDIGO_VIOLET_COLOR), color(INDIGO_CYAN_COLOR), edgeHue)
        let body = mix(color(INDIGO_CORE_COLOR), color(INDIGO_BODY_COLOR), smoothstep(0.05, 0.72, rim))
        let dye = mix(body, edge, smoothstep(0.28, 0.98, rim))
        let opacity = smoothstep(0, INDIGO_EDGE_FEATHER, facing)
        let finish = { color: dye, backdrop: vec3(0), opacity }
        return new PowderForceSurface({ refresh: () => finish }, null, false)
    }

    createPastelDiffusionSurface() {
        let radius = uniform(1)
        let tube = uniform(1)
        let center = modelViewMatrix.mul(vec4(0, 0, 0, 1)).x
        let span = modelViewMatrix.mul(vec4(1, 0, 0, 0)).xyz.length().mul(radius.add(tube))
        let horizontal = positionView.x.sub(center).div(span.max(0.0001))
        let vertical = verticalPosition(radius, tube)
        let phase = time.mul(PASTEL_GLOW_DRIFT_RATE)
        let drift = vec2(sin(phase), cos(phase.mul(PASTEL_GLOW_VERTICAL_RATE))).mul(PASTEL_GLOW_DRIFT)
        let glowCenter = PASTEL_GLOW_CENTER.add(drift)
        let glowOffset = vec2(horizontal, vertical).sub(glowCenter).mul(PASTEL_GLOW_SPREAD)
        let warmth = glowOffset.dot(glowOffset).negate().exp()
        let base = mix(color(PASTEL_LAVENDER), color(PASTEL_BLUE), smoothstep(0.15, 0.9, vertical))
        let warm = mix(color(PASTEL_YELLOW), color(PASTEL_CORAL), smoothstep(0.18, 0.94, horizontal.sub(drift.x)))
        let facing = normalViewGeometry.dot(positionViewDirection).abs().saturate()
        let edge = smoothstep(0.16, 0.94, facing.oneMinus())
        let surfaceColor = mix(mix(base, warm, warmth), color(PASTEL_MILK), edge.mul(0.7))
        let grainPosition = positionLocal.div(radius).mul(PASTEL_GRAIN_SCALE)
        let grainFade = smoothstep(0.4, 1.1, fwidth(grainPosition).length()).oneMinus()
        let grain = mx_noise_float(grainPosition, PASTEL_GRAIN_AMOUNT).mul(grainFade)
        let finish = {
            color: surfaceColor.add(grain).max(0),
            backdrop: vec3(0),
            opacity: smoothstep(0, PASTEL_EDGE_FEATHER, facing)
        }
        return new PowderForceSurface({
            refresh(settings, geometry) {
                radius.value = geometry.radius
                tube.value = geometry.tube
                return finish
            }
        }, null, false)
    }

    activate() {
        let { stage, halo } = this
        let { mesh, material } = halo
        this.originalShading = {
            colorNode: material.colorNode,
            emissiveNode: material.emissiveNode,
            opacityNode: material.opacityNode,
            transparent: material.transparent
        }
        this.originalLayers = mesh.layers.mask
        this.originalRenderScene = stage.renderScene
        mesh.layers.enable(HALO_LAYER)

        this.shadow = new SmoothHaloShadow(stage, halo, this.effectScale)
        this.effects = new HaloPostEffects(stage, mesh, HALO_LAYER, this.effectScale)
        let haloLayers = new mesh.layers.constructor()
        haloLayers.set(HALO_LAYER)
        this.scenePass = pass(stage.scene, stage.camera)
        this.haloPass = pass(stage.scene, stage.camera).setLayers(haloLayers)
        this.bloom = new PowderBloom(this.haloPass.getTextureNode())
        this.bloom.effectScale = this.effectScale
        this.effects.setup(this.scenePass, this.haloPass, this.bloom, float(0), float(1), this.premultipliedSurface, {
            transparent: true,
            depthTest: false,
            depthWrite: false,
            blending: CustomBlending,
            blendSrc: OneFactor,
            blendDst: OneMinusSrcAlphaFactor
        }, point => this.shadow.layer(point), this.separateShadow, this.backdropBloom)

        stage.renderScene = () => {
            if (stage.renderer.getRenderTarget() !== null) return this.originalRenderScene()
            if (this.effects.settings.indigoGrain) {
                mesh.updateWorldMatrix(true, false)
                stage.camera.updateMatrixWorld()
                this.viewToHalo.value.copy(mesh.matrixWorld).invert().multiply(stage.camera.matrixWorld)
            }
            this.shadow.render()
            this.effects.output.render(stage.renderer)
        }
        stage.add(this)
    }

    update(delta) {
        for (let [index, sweep] of this.sweeps.entries()) {
            sweep.elapsed += Math.min(delta, MAX_SWEEP_FRAME_SECONDS)
            let fraction = Math.min(1, sweep.elapsed / MATERIAL_CYCLE_SECONDS)
            sweep.progress = SWEEP_START + (1 - SWEEP_START) * fraction * (2 - fraction)
            this.shaders.slots[index].progress.value = sweep.progress
        }
        if (this.sweeps[0]?.progress >= 1) {
            while (this.sweeps[0]?.progress >= 1) this.baseMaterial = this.sweeps.shift().material
            this.refresh(true)
        }
        this.effectScale.value = 1
        let hero = this.timeline.anchored.rest
        if (this.preset.relativeEffects && hero) {
            let { camera } = this.stage
            camera.updateMatrixWorld()
            let currentDepth = -this.halo.mesh.getWorldPosition(this.cameraCenter).applyMatrix4(camera.matrixWorldInverse).z
            let heroDepth = this.stage.settings.cameraHeight - hero.positionY
            let heroLens = this.timeline.settings.poses.rest.lens ?? this.stage.settings.lens
            let heroProjection = 1 / Math.tan(lensToFov(heroLens) * Math.PI / 360)
            if (currentDepth > 0 && heroDepth > 0) {
                let ratio = this.halo.mesh.scale.x * camera.projectionMatrix.elements[5] / heroProjection * heroDepth / currentDepth
                this.effectScale.value = Math.max(0.02, Math.min(16, ratio))
            }
        }
        this.effects.update(delta, this.halo.reveal.progress.value >= 1 && this.halo.sliderSweep.value >= 1)
        for (let id of this.visibleMaterials) this.finishes.get(id).controller.advance(delta, this.effects)
        if (this.visibleMaterials.size > 1) this.surface.advance(0, this.effects)
        if (this.preset.hoverBloomThreshold !== undefined) {
            let hover = this.surface.hover.value
            this.bloom.threshold.value = this.preset.bloomThreshold * (1 - hover) + this.preset.hoverBloomThreshold * hover
        }
    }

    destroy() {
        if (!this.effects) return
        window.removeEventListener('click', this.clickHalo)
        this.stage.remove(this)
        this.stage.renderScene = this.originalRenderScene
        this.halo.mesh.layers.mask = this.originalLayers
        Object.assign(this.halo.material, this.originalShading, { needsUpdate: true })
        this.halo.mesh.material = this.halo.material
        for (let shaders of this.shaderCache.values()) this.disposeShaders(shaders)
        this.shaderCache.clear()
        this.pastelFur?.destroy()
        this.pastelFur = null
        this.effects.destroy()
        this.shadow.destroy()
        this.bloom.dispose()
        this.scenePass.dispose()
        this.haloPass.dispose()
        this.effects = null
        this.finishes = null
        this.surface = null
    }
}
