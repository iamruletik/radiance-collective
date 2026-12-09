import { atan, color, cos, mix, screenUV, sin, smoothstep, time, vec2, vec3 } from 'three/tsl'
import GlassSurface from './GlassSurface.js'

const FLUID_BODY_TINT = '#dbe8ff'
const INNER_GLASS_TINT = '#ef8daf'
const OUTER_GLASS_TINT = '#a4d7f5'
const FLUID_DRIFT_SPEED = 0.28
const FLUID_LEVEL = 0.22
const FLUID_ROLL_HEIGHT = 0.18
const FLUID_CURVE = 0.42
const FLUID_BOUNDARY_WIDTH = 0.53
const FLUID_BODY_DENSITY = 0.16
const FLUID_BOUNDARY_DENSITY = 0.18
const FLUID_BODY_IRIDESCENCE = 0.38
const FLUID_SPECTRAL_SPREAD = 2.2
const FLUID_STIR_RADIUS = 145
const FLUID_STIR_AMOUNT = 0.24
const GLASS_TINT_STRENGTH = 0.44
const RIM_IRIDESCENCE = 0.48
const RAINBOW_PHASE = vec3(0, 2 * Math.PI / 3, 4 * Math.PI / 3)

const spectrum = phase => cos(RAINBOW_PHASE.add(phase)).mul(0.5).add(0.5)

export default class LiquidGlassSurface {
    constructor(backdrop, effectScale, effects) {
        this.effects = effects
        this.glass = new GlassSurface(backdrop, null, effectScale, this)
    }

    refresh(settings, geometry) {
        return this.glass.refresh(settings, geometry)
    }

    sample(position, facing, entry, exit, coreHit, ringRadius, tubeRadius) {
        let { cursor, screen, gasAmount } = this.effects
        let distance = screenUV.sub(cursor).mul(screen).length()
        let stir = smoothstep(0, FLUID_STIR_RADIUS, distance).oneMinus().mul(gasAmount)
        let flow = time.mul(FLUID_DRIFT_SPEED)
        let safeTube = tubeRadius.max(0.001)
        let midpoint = mix(position, mix(entry, exit, 0.5), coreHit)
        let ringAngle = atan(midpoint.y, midpoint.x)
        let across = vec2(midpoint.xy.length().sub(ringRadius), midpoint.z).div(safeTube)
        let roll = ringAngle.sub(flow)
        let agitation = sin(flow.mul(4).add(across.x.mul(3))).mul(stir.mul(FLUID_STIR_AMOUNT))
        let level = sin(roll).mul(FLUID_ROLL_HEIGHT)
            .add(across.x.mul(across.x).mul(FLUID_CURVE)).add(agitation).add(FLUID_LEVEL)
        let waterline = across.y.sub(level)
        let water = smoothstep(-FLUID_BOUNDARY_WIDTH, FLUID_BOUNDARY_WIDTH, waterline).oneMinus()
        let distanceFromSurface = waterline.div(FLUID_BOUNDARY_WIDTH)
        let boundary = distanceFromSurface.mul(distanceFromSurface).negate().exp()
        let coverage = maxCoreCoverage(coreHit, facing)
        let boundaryColor = spectrum(roll.mul(2).add(across.x.mul(4)).add(waterline.mul(FLUID_SPECTRAL_SPREAD)))
        let bodyColor = mix(color(FLUID_BODY_TINT), boundaryColor, FLUID_BODY_IRIDESCENCE)
        let ringRadial = position.xy.length().sub(ringRadius)
        let outer = smoothstep(-0.65, 0.65, ringRadial.div(safeTube))
        let glassTint = mix(color(INNER_GLASS_TINT), color(OUTER_GLASS_TINT), outer)
        let rimAngle = atan(position.z, ringRadial)
        let rimSpectrum = spectrum(rimAngle.mul(2).add(ringAngle).sub(flow.mul(0.25)))
        let rimTint = mix(vec3(1), mix(glassTint, rimSpectrum, RIM_IRIDESCENCE), 0.68)
        let bodyAmount = water.mul(coverage).mul(FLUID_BODY_DENSITY)
        let edgeAmount = boundary.mul(coverage).mul(FLUID_BOUNDARY_DENSITY)
        return {
            color: bodyColor.mul(bodyAmount).add(boundaryColor.mul(edgeAmount)),
            transmission: mix(vec3(1), glassTint, coverage.mul(GLASS_TINT_STRENGTH))
                .mul(bodyAmount.add(edgeAmount).oneMinus()),
            rimTint
        }
    }
}

function maxCoreCoverage(coreHit, facing) {
    return coreHit.saturate().sqrt().max(smoothstep(0.2, 0.72, facing).mul(0.65))
}
