import { Mesh, BufferGeometry, TorusGeometry, MeshMatcapNodeMaterial, TextureLoader, DataTexture, Color, Vector2, SRGBColorSpace, RedFormat, LinearFilter, LinearMipmapLinearFilter } from 'three/webgpu'
import { uniform, positionLocal, uv, vec2, vec3, vec4, atan, abs, floor, fract, mix, step, PI, time, smoothstep, mx_noise_float, materialColor, texture, normalMap, sin, cos, fwidth } from 'three/tsl'

//Smooth (B-spline bicubic) texture read from four bilinear taps. Plain bilinear height steps once per texel, which shows as facets up close
const cubicWeights = t => {
    const cube = vec4(1, 2, 3, 4).sub(t).pow(3)
    const x = cube.x, y = cube.y.sub(cube.x.mul(4)), z = cube.z.sub(cube.y.mul(4)).add(cube.x.mul(6))
    return vec4(x, y, z, x.add(y).add(z).negate().add(6)).div(6)
}

const bicubic = (map, coordinate, size) => {
    const texel = coordinate.mul(size).sub(0.5), base = floor(texel), local = fract(texel)
    const weightsX = cubicWeights(local.x), weightsY = cubicWeights(local.y)
    const sums = vec4(weightsX.x.add(weightsX.y), weightsX.z.add(weightsX.w), weightsY.x.add(weightsY.y), weightsY.z.add(weightsY.w))
    const offsets = vec4(base.x.sub(0.5), base.x.add(1.5), base.y.sub(0.5), base.y.add(1.5))
        .add(vec4(weightsX.y, weightsX.w, weightsY.y, weightsY.w).div(sums)).div(vec4(size.x, size.x, size.y, size.y))
    const tap = (x, y) => texture(map, vec2(x, y)).r
    const blendX = sums.x.div(sums.x.add(sums.y)), blendY = sums.z.div(sums.z.add(sums.w))
    return mix(mix(tap(offsets.y, offsets.w), tap(offsets.x, offsets.w), blendX), mix(tap(offsets.y, offsets.z), tap(offsets.x, offsets.z), blendX), blendY)
}
import reliefUrl from '/assets/normals/heightmap-example.jpg'
import goldMatcapUrl from '/assets/matcap/gold0.png'
import { bevelHeight } from './bevel.js'

const GREEN_HAZE_RIDGES = {
    broad: { count: 2, profilePower: 1.5, waveAmplitude: 0.18, minimumLift: 0 },
    thin: { count: 20, profilePower: 5, waveAmplitude: 0.6, minimumLift: 0.82 }
}
const LINE_ROLL_RATE = 0.0375
const LINE_CREST_RATE = 0.14
const LINE_CREST_HALF_WIDTH = 0.34
const LINE_WAVE_COUNT = 5
const LINE_SLOPE = 0.46
const LINE_FOOTPRINT_FADE = [0.12, 0.32]

//The gold ring, its material sweep, and the slider lettering
export default class Halo {
    constructor(settings) {
        this.settings = settings
        this.loader = new TextureLoader()
        this.material = new MeshMatcapNodeMaterial()
        this.mesh = new Mesh(new BufferGeometry(), this.material)
        this.radius = uniform(1)
        this.reveal = {
            progress: uniform(0),
            edgeColor: uniform(new Color()),
            edgeIntensity: uniform(0),
            edgeWidth: uniform(0),
            edgeSoftness: uniform(0),
            noiseScale: uniform(0),
            noiseSpeed: uniform(0),
            noiseStrength: uniform(0)
        }
        this.sliderSweep = uniform(1)
        this.revealProgress = this.reveal.progress.mul(this.sliderSweep)
        this.relief = {
            lettering: uniform(0),
            strength: uniform(0),
            center: uniform(0),
            span: uniform(1),
            band: uniform(1),
            size: uniform(new Vector2(1, 1)),
            texel: uniform(new Vector2())
        }
    }

    //The shape is generated, so the silhouette renders at once. `loaded` resolves when the textures arrive and the relief is built
    setup() {
        const reliefMask = this.loadTexture(reliefUrl)
        this.reliefMask = reliefMask.texture
        const relief = reliefMask.loaded.then(({ image }) => {
            this.reliefImage = image
            this.bevelRelief()
            this.setupRelief()
            this.fitRelief()
        })
        this.loaded = Promise.all([relief, this.loadMatcap()])
        this.setupShading()
        this.refresh()
    }

    setupShading() {
        const { edgeColor, edgeIntensity, edgeWidth, edgeSoftness, noiseScale, noiseSpeed, noiseStrength } = this.reveal

        //Sweep field: 0 on one side of the ring, 1 on the other, roughened by noise
        const point = positionLocal.div(this.radius)
        const noise = mx_noise_float(point.mul(noiseScale).add(time.mul(noiseSpeed)), 0.5, 0.5)
        const field = abs(atan(point.y, point.x)).div(PI).add(noise.mul(noiseStrength))
        const margin = edgeWidth.add(edgeSoftness)
        this.sweep = progress => {
            const front = progress.mul(noiseStrength.add(1).add(margin.mul(2))).sub(margin) //Starts before the field and ends past it, so 0 is none and 1 all
            return { covered: smoothstep(front.sub(edgeSoftness), front, field).oneMinus(), edge: smoothstep(0, edgeWidth, abs(field.sub(front))).oneMinus() }
        }

        this.materialSweep = this.sweep(this.revealProgress)
        const { coordinate, inside } = this.reliefCoordinates()
        this.sliderInk = texture(this.reliefMask, coordinate).r.mul(inside).mul(this.relief.lettering)
        this.material.colorNode = materialColor.mul(this.materialSweep.covered).mul(this.sliderInk.oneMinus())
        this.material.emissiveNode = mix(edgeColor.mul(edgeIntensity).mul(this.materialSweep.edge), vec3(1), this.sliderInk)
    }

    reliefCoordinates() {
        const { center, span, band } = this.relief
        const around = fract(uv().x.sub(center).add(0.5)).sub(0.5).div(span).add(0.5)
        const across = uv().y.sub(0.5).div(band).add(0.5).oneMinus()
        return {
            coordinate: vec2(around, across.oneMinus()),
            inside: step(0, around).mul(step(around, 1)).mul(step(0, across)).mul(step(across, 1))
        }
    }

    setupRelief() {
        const { strength, size, texel, lettering } = this.relief
        const { coordinate, inside } = this.reliefCoordinates()
        const height = shift => bicubic(this.reliefTexture, coordinate.add(shift.mul(vec2(1, -1))), size)
        const slope = vec2(height(vec2(texel.x, 0)).sub(height(vec2(texel.x.negate(), 0))), height(vec2(0, texel.y)).sub(height(vec2(0, texel.y.negate()))))
        let combinedSlope = slope.mul(strength).mul(inside).mul(lettering).negate()
        if (this.greenHazeRelief) {
            let { count, profilePower, waveAmplitude, minimumLift } = GREEN_HAZE_RIDGES[this.greenHazeRelief]
            let across = uv().y.mul(count)
            let wave = sin(uv().x.mul(2 * Math.PI * LINE_WAVE_COUNT)).mul(waveAmplitude)
            let rollOffset = time.mul(LINE_ROLL_RATE * count)
            let rolling = across.add(wave).sub(rollOffset)
            let phase = rolling.mul(2 * Math.PI)
            let ridge = floor(rolling.add(0.5))
            let ridgePosition = ridge.add(rollOffset).sub(wave).div(count)
            let crestDistance = fract(ridgePosition.sub(time.mul(LINE_CREST_RATE)).add(0.5)).sub(0.5).abs()
            let crest = smoothstep(0, LINE_CREST_HALF_WIDTH, crestDistance).oneMinus()
            let lift = mix(minimumLift, 1, crest)
            let profile = cos(phase).mul(0.5).add(0.5).pow(profilePower)
            let antialias = smoothstep(...LINE_FOOTPRINT_FADE, fwidth(rolling)).oneMinus()
            let lineSlope = sin(phase).mul(profile).mul(LINE_SLOPE).mul(antialias).mul(lift)
            combinedSlope = combinedSlope.add(vec2(0, lineSlope))
        }
        this.material.normalNode = normalMap(vec3(combinedSlope.mul(this.materialSweep.covered), 1).mul(0.5).add(0.5))
        this.material.needsUpdate = true
    }

    refresh() {
        const { color, radius, tube, radialSegments, tubularSegments } = this.settings

        this.mesh.geometry.dispose()
        this.mesh.geometry = new TorusGeometry(radius, tube, radialSegments, tubularSegments)
        this.radius.value = radius
        this.material.color.set(color)
        if (!this.reliefImage) return
        if (this.settings.reliefBevel != this.reliefBevel) this.bevelRelief()
        this.fitRelief()
    }

    setGreenHazeRelief(profile) {
        if (this.greenHazeRelief === profile) return
        this.greenHazeRelief = profile
        if (this.reliefTexture) this.setupRelief()
    }

    //Helpers
    //The heightmap's hard edges blurred into ramps, same texture rewritten when the bevel changes
    bevelRelief() {
        const { data, width, height } = bevelHeight(this.reliefImage, this.settings.reliefBevel)
        if (this.reliefTexture) this.reliefTexture.image.data.set(data)
        else this.reliefTexture = Object.assign(new DataTexture(data, width, height, RedFormat), { magFilter: LinearFilter, minFilter: LinearMipmapLinearFilter, generateMipmaps: true })
        this.reliefTexture.needsUpdate = true
        this.reliefBevel = this.settings.reliefBevel
    }

    //Band is the share of the tube the text covers. Its width round the ring follows from the image's aspect, so it never stretches
    fitRelief() {
        const { radius, tube, relief, reliefScale, reliefSoftness, reliefCenter, reliefBand } = this.settings
        const { width, height } = this.reliefImage
        this.relief.strength.value = reliefScale * (relief == 'dent' ? -1 : 1) //Negative strength inverts the relief
        this.relief.center.value = reliefCenter
        this.relief.band.value = reliefBand
        this.relief.span.value = width / height * reliefBand * tube / (radius - tube) //Inner side's circumference vs the tube's, both × 2π
        this.relief.size.value.set(width, height)
        this.relief.texel.value.set(reliefSoftness / width, reliefSoftness / height) //Slope sampled this many texels apart
    }

    //The texture exists at once so the shader compiles once, its image fills in on arrival
    loadTexture(url) {
        let texture
        const loaded = new Promise((resolve, reject) => { texture = this.loader.load(url, resolve, undefined, reject) })
        return { texture, loaded }
    }

    loadMatcap() {
        const { texture, loaded } = this.loadTexture(goldMatcapUrl)
        texture.colorSpace = SRGBColorSpace
        this.material.matcap?.dispose()
        this.material.matcap = texture
        this.material.needsUpdate = true
        return loaded
    }

    destroy() {
        this.mesh.removeFromParent()
        this.mesh.geometry.dispose()
        this.material.matcap?.dispose()
        this.reliefMask?.dispose()
        this.reliefTexture?.dispose()
        this.material.dispose()
    }
}
