import { Color, CustomBlending, OneFactor, OneMinusSrcAlphaFactor, Vector3 } from 'three/webgpu'
import { atan, color, cos, float, floor, fract, fwidth, mix, modelViewMatrix, mx_noise_float, normalView, normalViewGeometry, pass, positionLocal, positionView, positionViewDirection, screenCoordinate, screenUV, sin, smoothstep, time, uniform, vec2, vec3, vec4 } from 'three/tsl'
import BloomNode from 'three/addons/tsl/display/BloomNode.js'
import { lensToFov } from '../../core/Stage.js'
import absolute from './preset.json' with { type: 'json' }
import GlassBackdrop from './GlassBackdrop.js'
import FrostedSurface from './FrostedSurface.js'
import GlassSurface from './GlassSurface.js'
import HaloPostEffects from './HaloPostEffects.js'
import PowderForceSurface from './PowderForceSurface.js'
import SmoothHaloShadow from './SmoothHaloShadow.js'
import PastelFur from './PastelFur.js'
import LiquidGlassSurface from './LiquidGlassSurface.js'

const HALO_LAYER = 1
const POWDER_REVEAL_COLOR = '#ffd395'
const ABSOLUTE_HOVER_LIGHT = { hoverWhiteRadius: 65, hoverBloomThreshold: 0.28 }
const GREEN_HAZE_PRESET = {
    ...absolute,
    greenHaze: true,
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
    powderAbsolute: { ...absolute, ...ABSOLUTE_HOVER_LIGHT },
    powderAbsoluteSoft: { ...absolute, ...ABSOLUTE_HOVER_LIGHT, soft: true, revealColor: '#ffe4b4' },
    powderLightTube: { ...absolute, lightTube: true, revealColor: '#ffeeae', cursorGasTurbulence: 0, cursorGasSpeed: 0 },
    powderOrangePeach: {
        ...absolute,
        orangePeach: true,
        revealColor: '#ffac74',
        bloomStrength: 0,
        bloomThreshold: 0.35,
        haloShadowColor: '#7da4c8',
        haloShadowOpacity: 0.26,
        haloShadowSoftness: 12,
        haloShadowY: 8
    },
    powderOrangeHaze: {
        ...absolute,
        orangeHaze: true,
        revealColor: '#ffd1a3',
        cursorGasTurbulence: 0,
        cursorGasSpeed: 0,
        bloomStrength: 0.1,
        bloomThreshold: 0.36,
        exposure: 0.92,
        haloShadowColor: '#ffffff',
        haloShadowOpacity: 0.32,
        haloShadowSoftness: 4
    },
    powderGreenHaze: GREEN_HAZE_PRESET,
    powderGreenHazeThin: { ...GREEN_HAZE_PRESET, greenHazeRelief: 'thin' },
    powderIndigoGrain: {
        ...absolute,
        indigoGrain: true,
        revealColor: '#78c3ff',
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
        hoverWashColor: '#c7dcff',
        hoverShadowColor: '#4c568e',
        hoverShadowOpacity: 0.17,
        hoverShadowY: 7,
        halftoneSize: 3.5,
        haloShadowColor: '#738fde',
        haloShadowOpacity: 0.16,
        haloShadowSoftness: 9
    },
    powderPastelDiffusion: {
        ...absolute,
        pastelDiffusion: true,
        revealColor: '#ffd2da',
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
        shellBodyColor: '#fff0c1',
        shellDeepColor: '#ec9ab1',
        shellInnerColor: '#ffcb98',
        shellGhostColor: '#eeb8d2',
        shellSheenColor: '#ffe6c7',
        haloShadowColor: '#b89ed0',
        haloShadowOpacity: 0.12,
        haloShadowSoftness: 14
    },
    powderLiquidGlass: {
        ...absolute,
        liquidGlass: true,
        revealColor: '#ffd5ef',
        tintColor: '#eef4ff',
        tintDensity: 0.035,
        wallThickness: 0.08,
        ior: 1.42,
        refractionDepth: 4.8,
        dispersion: 0.22,
        blur: 0.42,
        transmission: 0.96,
        halftoneMix: 0,
        glowColor: '#d8dfff',
        glowHalftone: '#e3e8ff',
        glowIntensity: 0.04,
        rimColor: '#f1f3ff',
        rimPower: 13,
        rimIntensity: 0.63,
        causticColor: '#c0ccff',
        causticIntensity: 0.08,
        iridescence: 0.47,
        panelIntensity: 0.72,
        panelSoftness: 0.12,
        keyIntensity: 0.8,
        keySize: 0.18,
        keySoftness: 0.21,
        streakIntensity: 0.42,
        streakWidth: 0.014,
        streakLength: 0.34,
        streakAngle: -28,
        lightBackgroundContrast: 0,
        bloomStrength: 0.04,
        bloomThreshold: 0.42,
        hoverBloomBoost: 0.24,
        hoverBloomRadius: 145,
        hoverBloomSpill: 0,
        cursorGasPush: 0,
        cursorGasTurbulence: 0,
        cursorGasSpeed: 0,
        haloShadowColor: '#a3afd8',
        haloShadowOpacity: 0.16,
        haloShadowSoftness: 8,
        haloShadowY: 3
    },
    powderMoltenGlow: {
        ...absolute,
        moltenGlow: true,
        revealColor: '#ffbb57',
        lightBackgroundContrast: 0,
        shellHoverAmount: 0,
        bloomStrength: 0.19,
        bloomThreshold: 0.35,
        bloomRadius: 0.55,
        hoverBloomBoost: 0.48,
        hoverBloomRadius: 155,
        hoverBloomSpill: 0,
        cursorGasRadius: 140,
        cursorGasPush: 7,
        cursorGasTurbulence: 0,
        cursorGasSpeed: 0,
        haloShadowColor: '#a13716',
        haloShadowOpacity: 0.12,
        haloShadowSoftness: 10
    },
    powderRelative: { ...absolute, relativeEffects: true },
    powderPlastic: { ...absolute, relativeEffects: true, plastic: true, revealColor: '#f5bd53' }
}

const SATIN_LIGHT = vec3(-0.4, 0.65, 0.65).normalize()
const SATIN_AMBIENT = 0.32
const SATIN_DIFFUSE = 0.58
const SATIN_SHEEN = 0.18
const SATIN_EXPONENT = 12
const TUBE_CENTER_COLOR = '#ff7900'
const TUBE_EDGE_COLOR = '#ffe4a3'
const TUBE_GRADIENT_POWER = 1.5
const HAZE_CORE_COLOR = '#f77b13'
const HAZE_BODY_COLOR = '#ff9b35'
const HAZE_HIGHLIGHT_COLOR = '#ffdab5'
const HAZE_DRIFT_SPEED = 0.28
const HAZE_DRIFT_AMOUNT = 0.28
const HAZE_LIGHT_TRANSITION = [0.45, 0.95]
const HAZE_HIGHLIGHT_TRANSITION = [0.38, 0.92]
const HAZE_EDGE_BIAS = 0.3
const HAZE_EDGE_FEATHER = 0.24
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
const INDIGO_CORE_COLOR = '#252166'
const INDIGO_BODY_COLOR = '#4145bf'
const INDIGO_CYAN_COLOR = '#18a9e5'
const INDIGO_VIOLET_COLOR = '#7253d8'
const INDIGO_EDGE_FEATHER = 0.22
const PASTEL_BLUE = '#6496cc'
const PASTEL_LAVENDER = '#a09bc9'
const PASTEL_YELLOW = '#ffe0a0'
const PASTEL_CORAL = '#f48d9a'
const PASTEL_MILK = '#e1dfec'
const PASTEL_GLOW_CENTER = vec2(0.53, 0.36)
const PASTEL_GLOW_SPREAD = vec2(1.35, 2.1)
const PASTEL_GLOW_DRIFT = vec2(0.23, 0.15)
const PASTEL_GLOW_DRIFT_RATE = 0.42
const PASTEL_GLOW_VERTICAL_RATE = 0.73
const PASTEL_EDGE_FEATHER = 0.22
const PASTEL_GRAIN_SCALE = 150
const PASTEL_GRAIN_AMOUNT = 0.026
const MOLTEN_DARK = '#40140c'
const MOLTEN_RED = '#a22b06'
const MOLTEN_AMBER = '#ff9b20'
const MOLTEN_HOT = '#fff3bf'
const MOLTEN_FLOW_RATE = 0.4
const MOLTEN_FLOW_REPEATS = 3
const MOLTEN_ANGULAR_SPEED = 0.2
const MOLTEN_WARP_SCALE = 2.4
const MOLTEN_WARP_AMOUNT = 1.7
const MOLTEN_CURSOR_HEAT = 0.42
const MOLTEN_EDGE_FEATHER = 0.16
const MOLTEN_RIM_TRANSITION = [0.025, 0.6]
const MOLTEN_CORE_HEAT = 0.27
const MOLTEN_MIN_FLOW_HEAT = 0.32
const MOLTEN_HOT_INTENSITY = 1.42
const MOLTEN_HIGHLIGHT_RANGE = [0.69, 1.06]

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
        this.exposure = uniform(1)
        this.revealColor = uniform(new Color())
        this.backdropBloom = uniform(0)
        this.separateShadow = uniform(1)
        this.premultipliedSurface = uniform(0)
        this.cameraCenter = new Vector3()
        this.pageColor = new Color()
    }

    setup() {
        this.refresh()
    }

    refresh() {
        let preset = Object.hasOwn(PRESETS, this.settings.material) ? PRESETS[this.settings.material] : null
        if (!preset) {
            this.destroy()
            return
        }
        if (!this.effects) this.activate()
        if (preset.moltenGlow) {
            this.moltenGlowSurface ??= this.createMoltenGlowSurface()
            this.surface = this.moltenGlowSurface
        } else if (preset.liquidGlass) {
            this.backdrop ??= new GlassBackdrop(this.stage, this.halo)
            this.liquidGlassSurface ??= new LiquidGlassSurface(this.backdrop, this.effectScale, this.effects)
            this.surface = this.liquidGlassSurface
        } else if (preset.pastelDiffusion) {
            this.pastelDiffusionSurface ??= this.createPastelDiffusionSurface()
            this.surface = this.pastelDiffusionSurface
        } else if (preset.indigoGrain) {
            this.indigoGrainSurface ??= this.createIndigoGrainSurface()
            this.surface = this.indigoGrainSurface
        } else if (preset.greenHaze) {
            this.greenHazeSurface ??= this.createGreenHazeSurface()
            this.surface = this.greenHazeSurface
        } else if (preset.orangePeach) {
            this.orangePeachSurface ??= this.createOrangePeachSurface()
            this.surface = this.orangePeachSurface
        } else if (preset.orangeHaze) {
            if (!this.orangeHazeSurface) {
                let facing = normalView.dot(positionViewDirection).abs().saturate()
                let edge = facing.oneMinus()
                let phase = time.mul(HAZE_DRIFT_SPEED)
                let light = vec3(sin(phase).mul(HAZE_DRIFT_AMOUNT).sub(0.65), cos(phase).mul(HAZE_DRIFT_AMOUNT).add(0.75), 0.2).normalize()
                let lightFacing = normalView.dot(light).mul(0.5).add(0.5)
                let backlight = smoothstep(...HAZE_LIGHT_TRANSITION, lightFacing)
                let body = mix(color(HAZE_CORE_COLOR), color(HAZE_BODY_COLOR), backlight)
                let gradient = smoothstep(...HAZE_HIGHLIGHT_TRANSITION, lightFacing.mul(mix(1 - HAZE_EDGE_BIAS, 1, edge)))
                let opacity = smoothstep(0, HAZE_EDGE_FEATHER, facing)
                let finish = { color: mix(body, color(HAZE_HIGHLIGHT_COLOR).div(this.exposure), gradient), backdrop: vec3(0), opacity }
                this.orangeHazeSurface = new PowderForceSurface({ refresh: () => finish }, null, false)
            }
            this.surface = this.orangeHazeSurface
        } else if (preset.lightTube) {
            if (!this.lightTubeSurface) {
                let edge = normalView.dot(positionViewDirection).abs().saturate().oneMinus().pow(TUBE_GRADIENT_POWER)
                let finish = { color: mix(color(TUBE_CENTER_COLOR), color(TUBE_EDGE_COLOR), edge), backdrop: vec3(0), opacity: float(1) }
                this.lightTubeSurface = new PowderForceSurface({ refresh: () => finish }, null, false)
            }
            this.surface = this.lightTubeSurface
        } else if (preset.plastic) {
            if (!this.plasticSurface) {
                let diffuse = normalView.dot(SATIN_LIGHT).saturate().mul(SATIN_DIFFUSE).add(SATIN_AMBIENT)
                let halfway = SATIN_LIGHT.add(positionViewDirection).normalize()
                let highlight = normalView.dot(halfway).saturate().pow(SATIN_EXPONENT).mul(SATIN_SHEEN)
                let finish = { color: color(preset.tintColor).mul(diffuse).add(highlight), backdrop: vec3(0), opacity: float(1) }
                this.plasticSurface = new PowderForceSurface({ refresh: () => finish })
            }
            this.surface = this.plasticSurface
        } else if (preset.soft) {
            this.softSurface ??= new PowderForceSurface(new GlassSurface(null, new FrostedSurface(), this.effectScale), null, false)
            this.surface = this.softSurface
        } else {
            this.backdrop ??= new GlassBackdrop(this.stage, this.halo)
            this.glassSurface ??= new PowderForceSurface(new GlassSurface(this.backdrop, new FrostedSurface(), this.effectScale))
            this.surface = this.glassSurface
        }
        this.preset = {
            ...preset,
            reflectionStrength: this.settings.glassReflection ?? preset.reflectionStrength,
            metalAmount: preset.indigoGrain || preset.pastelDiffusion || preset.moltenGlow ? 0 : this.settings.metalness ?? preset.metalAmount,
            roughness: this.settings.frost ?? preset.roughness,
            refractionScale: this.settings.refractionScale ?? 1
        }
        let surface = this.surface.refresh(this.preset, this.halo.settings)
        if (preset.pastelDiffusion) {
            this.pastelFur ??= new PastelFur(this.halo, surface.color, this.surface, HALO_LAYER)
            this.pastelFur.refresh(this.halo.settings)
        } else if (this.pastelFur) {
            this.pastelFur.destroy()
            this.pastelFur = null
        }
        this.halo.setGreenHazeRelief(preset.greenHaze ? preset.greenHazeRelief ?? 'broad' : null)
        this.shadow.refresh(preset)
        this.shadow.opacity.value = preset.haloShadowOpacity
        let featheredEdge = preset.orangeHaze || preset.orangePeach || preset.greenHaze || preset.indigoGrain || preset.pastelDiffusion || preset.moltenGlow
        this.separateShadow.value = featheredEdge ? 0 : 1
        this.premultipliedSurface.value = featheredEdge ? 1 : 0
        this.effects.refresh(preset)
        this.effects.baseBloom.value = preset.bloomStrength
        this.bloom.radius.value = preset.bloomRadius
        this.bloom.threshold.value = preset.bloomThreshold
        this.bloom.smoothWidth.value = preset.bloomSoftKnee

        let background = getComputedStyle(document.body).backgroundColor
        this.pageColor.setStyle(background === 'rgba(0, 0, 0, 0)' ? getComputedStyle(document.documentElement).backgroundColor : background)
        let luminance = this.pageColor.r * 0.2126 + this.pageColor.g * 0.7152 + this.pageColor.b * 0.0722
        this.exposure.value = 1 - luminance * preset.lightBackgroundContrast * 0.65
        this.backdropBloom.value = 1 - luminance
        this.revealColor.value.set(preset.revealColor ?? POWDER_REVEAL_COLOR)

        let samplePage = (preset.liquidGlass || this.surface === this.glassSurface) && (this.settings.samplePage ?? true)
        if (this.activeSurface === surface && this.samplePage === samplePage) return
        let { material, reveal } = this.halo
        let sweep = this.halo.materialSweep
        this.activeSurface = surface
        this.samplePage = samplePage
        material.colorNode = vec3(0)
        let surfaceColor = surface.color.mul(this.exposure).mul(preset.exposure ?? 1)
        if (samplePage || preset.soft) surfaceColor = surfaceColor.add(surface.backdrop)
        let sweptColor = surfaceColor.mul(sweep.covered).add(this.revealColor.mul(reveal.edgeIntensity).mul(sweep.edge))
        material.emissiveNode = mix(sweptColor, vec3(1), this.halo.sliderInk)
        material.opacityNode = mix(1, surface.opacity, sweep.covered)
        material.transparent = true
        material.needsUpdate = true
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

    createMoltenGlowSurface() {
        let { cursor, screen, gasAmount, gasRadius } = this.effects
        let point = positionLocal.div(this.halo.radius.max(0.001))
        let phase = time.mul(MOLTEN_FLOW_RATE)
        let drift = vec3(cos(phase), sin(phase), sin(phase.mul(0.63)))
        let warp = mx_noise_float(point.mul(MOLTEN_WARP_SCALE).add(drift.mul(0.34))).mul(MOLTEN_WARP_AMOUNT)
        let angle = atan(point.y, point.x)
        let flow = angle.sub(time.mul(MOLTEN_ANGULAR_SPEED)).mul(MOLTEN_FLOW_REPEATS).add(point.z.mul(4.2)).add(warp)
        let cursorDistance = screenUV.sub(cursor).mul(screen).length()
        let cursorHeat = smoothstep(0, gasRadius, cursorDistance).oneMinus().mul(gasAmount).mul(MOLTEN_CURSOR_HEAT)
        let facing = normalViewGeometry.dot(positionViewDirection).abs().saturate()
        let rimWeight = smoothstep(...MOLTEN_RIM_TRANSITION, facing.oneMinus())
        let flowHeat = mix(MOLTEN_MIN_FLOW_HEAT, 1, sin(flow).mul(0.5).add(0.5))
        let heat = flowHeat.add(cursorHeat).mul(mix(MOLTEN_CORE_HEAT, 1, rimWeight))
        let red = mix(color(MOLTEN_DARK), color(MOLTEN_RED), smoothstep(0.12, 0.55, heat))
        let amber = mix(red, color(MOLTEN_AMBER), smoothstep(0.42, 0.81, heat))
        let light = mix(amber, color(MOLTEN_HOT).mul(MOLTEN_HOT_INTENSITY), smoothstep(...MOLTEN_HIGHLIGHT_RANGE, heat))
        let finish = { color: light, backdrop: vec3(0), opacity: smoothstep(0, MOLTEN_EDGE_FEATHER, facing) }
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
            if (this.samplePage) this.backdrop.render()
            this.shadow.render()
            this.effects.output.render(stage.renderer)
        }
        stage.add(this)
    }

    update(delta) {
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
        this.surface.advance?.(delta, this.effects)
        if (this.preset.hoverBloomThreshold !== undefined) {
            let hover = this.surface.hover.value
            this.bloom.threshold.value = this.preset.bloomThreshold * (1 - hover) + this.preset.hoverBloomThreshold * hover
        }
    }

    destroy() {
        if (!this.effects) return
        this.stage.remove(this)
        this.stage.renderScene = this.originalRenderScene
        this.halo.mesh.layers.mask = this.originalLayers
        Object.assign(this.halo.material, this.originalShading, { needsUpdate: true })
        this.halo.setGreenHazeRelief(null)
        this.pastelFur?.destroy()
        this.pastelFur = null
        this.effects.destroy()
        this.shadow.destroy()
        this.backdrop?.dispose()
        this.bloom.dispose()
        this.scenePass.dispose()
        this.haloPass.dispose()
        this.effects = null
        this.backdrop = null
        this.glassSurface = null
        this.plasticSurface = null
        this.lightTubeSurface = null
        this.orangeHazeSurface = null
        this.orangePeachSurface = null
        this.greenHazeSurface = null
        this.indigoGrainSurface = null
        this.pastelDiffusionSurface = null
        this.liquidGlassSurface = null
        this.moltenGlowSurface = null
        this.softSurface = null
        this.surface = null
        this.activeSurface = null
    }
}
