import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, MeshBasicNodeMaterial, Vector3 } from 'three/webgpu'
import { attribute, cameraProjectionMatrix, color, mix, modelViewMatrix, positionLocal, sin, smoothstep, time, transpose, uv, vec2, vec3, vec4 } from 'three/tsl'

const RING_SAMPLES = 1024
const TUBE_SAMPLES = 120
const STRAND_COUNT = RING_SAMPLES * TUBE_SAMPLES
const STRAND_MIN_LENGTH = 0.22
const STRAND_MAX_LENGTH = 0.68
const STRAND_WIDTH = 0.018
const STRAND_ROOT_DEPTH = 0.012
const STRAND_LEAN = 0.68
const STRAND_SEED = 14833
const STRAND_TAU = Math.PI * 2
const STRAND_TIP_COLOR = '#f6f6f6'
const STRAND_HOVER_STRETCH = 0.9
const STRAND_HOVER_NUDGE = 0.68
const STRAND_NUDGE_CENTER_SOFTNESS = 7
const STRAND_WIND_AMOUNT = 0.35
const STRAND_WIND_DIRECTION = vec3(0.8, 0.3, 0.45).normalize()
const STRAND_WIND_SPATIAL_RATE = vec3(0.17, 0.11, 0.24)
const STRAND_WIND_SPEED = 2.1

export default class PastelFur {
    constructor(halo, surfaceColor, surfaceHover, layer) {
        this.halo = halo
        this.material = new MeshBasicNodeMaterial({
            transparent: true,
            depthWrite: false,
            side: DoubleSide,
            forceSinglePass: true
        })
        let strandUV = uv()
        let tipBlend = strandUV.y.mul(0.58)
        let luminance = strandUV.x.mul(0.26).add(0.76)
        this.material.colorNode = mix(surfaceColor, color(STRAND_TIP_COLOR), tipBlend).mul(luminance)
        this.material.opacityNode = smoothstep(0.28, 1, strandUV.y).oneMinus()
            .mul(halo.materialSweep.covered).mul(0.72)
        let extension = attribute('strandExtension', 'vec3')
        let root = positionLocal.sub(extension)
        let clip = cameraProjectionMatrix.mul(modelViewMatrix.mul(vec4(root, 1)))
        let rootUV = clip.xy.div(clip.w.max(0.0001)).mul(vec2(0.5, -0.5)).add(0.5)
        let cursorOffset = rootUV.sub(surfaceHover.cursor).mul(surfaceHover.screen)
        let distance = cursorOffset.length()
        let falloff = smoothstep(0, surfaceHover.spotRadius.max(1), distance).oneMinus()
        let hoverWeight = falloff.mul(surfaceHover.hover)
        let stretch = extension.mul(hoverWeight.mul(STRAND_HOVER_STRETCH))
        let tipLength = extension.length()
        let viewPush = vec2(cursorOffset.x, cursorOffset.y.negate()).div(distance.max(STRAND_NUDGE_CENTER_SOFTNESS))
        let meshScale = modelViewMatrix.mul(vec4(1, 0, 0, 0)).xyz.length().max(0.0001)
        let localPush = transpose(modelViewMatrix).mul(vec4(viewPush, 0, 0)).xyz.div(meshScale)
        let nudge = localPush.mul(tipLength).mul(hoverWeight).mul(STRAND_HOVER_NUDGE)

        let normal = attribute('normal', 'vec3')
        let tangentWind = STRAND_WIND_DIRECTION.sub(normal.mul(normal.dot(STRAND_WIND_DIRECTION)))
        let gust = sin(root.dot(STRAND_WIND_SPATIAL_RATE).add(time.mul(STRAND_WIND_SPEED)))
        let wind = tangentWind.mul(gust.mul(tipLength).mul(STRAND_WIND_AMOUNT))
        this.root = root
        this.offset = extension.add(stretch).add(nudge).add(wind)
        this.mesh = new Mesh(new BufferGeometry(), this.material)
        this.mesh.layers.set(layer)
        this.mesh.renderOrder = 1
        this.halo.mesh.add(this.mesh)
    }

    materialWithCoverage(coverage) {
        let material = this.material.clone()
        material.positionNode = this.root.add(this.offset.mul(coverage(this.root)))
        return material
    }

    refresh({ radius, tube }) {
        if (this.radius === radius && this.tube === tube) return
        this.radius = radius
        this.tube = tube
        let positions = new Float32Array(STRAND_COUNT * 9)
        let normals = new Float32Array(STRAND_COUNT * 9)
        let extensions = new Float32Array(STRAND_COUNT * 9)
        let coordinates = new Float32Array(STRAND_COUNT * 6)
        let seed = STRAND_SEED
        let random = () => {
            seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
            return seed / 2 ** 32
        }
        let ringTangent = new Vector3()
        let tubeTangent = new Vector3()
        let normal = new Vector3()
        let root = new Vector3()
        let tip = new Vector3()
        let widthDirection = new Vector3()
        let vertex = new Vector3()
        let strand = 0
        let maxExtension = 0
        let rootTube = tube * (1 - STRAND_ROOT_DEPTH)

        for (let around = 0; around < RING_SAMPLES; around++) {
            for (let across = 0; across < TUBE_SAMPLES; across++) {
                let ringAngle = (around + random()) / RING_SAMPLES * STRAND_TAU
                let tubeAngle = (across + random()) / TUBE_SAMPLES * STRAND_TAU
                let ringX = Math.cos(ringAngle)
                let ringY = Math.sin(ringAngle)
                let tubeOut = Math.cos(tubeAngle)
                let tubeUp = Math.sin(tubeAngle)
                let distance = radius + rootTube * tubeOut
                normal.set(ringX * tubeOut, ringY * tubeOut, tubeUp)
                ringTangent.set(-ringY, ringX, 0)
                tubeTangent.set(-ringX * tubeUp, -ringY * tubeUp, tubeOut)
                root.set(ringX * distance, ringY * distance, rootTube * tubeUp)

                let length = tube * (STRAND_MIN_LENGTH + random() * (STRAND_MAX_LENGTH - STRAND_MIN_LENGTH))
                let lean = (random() - 0.5) * STRAND_LEAN
                tip.copy(root).addScaledVector(normal, length)
                    .addScaledVector(ringTangent, length * (STRAND_LEAN + lean))
                    .addScaledVector(tubeTangent, length * lean)
                let widthAngle = random() * STRAND_TAU
                widthDirection.copy(ringTangent).multiplyScalar(Math.cos(widthAngle))
                    .addScaledVector(tubeTangent, Math.sin(widthAngle))
                let halfWidth = tube * STRAND_WIDTH * (0.6 + random() * 0.6) * 0.5
                let positionIndex = strand * 9
                vertex.copy(root).addScaledVector(widthDirection, -halfWidth).toArray(positions, positionIndex)
                vertex.copy(root).addScaledVector(widthDirection, halfWidth).toArray(positions, positionIndex + 3)
                tip.toArray(positions, positionIndex + 6)
                vertex.subVectors(tip, root).toArray(extensions, positionIndex + 6)
                maxExtension = Math.max(maxExtension, vertex.length())
                for (let index = 0; index < 3; index++) normal.toArray(normals, positionIndex + index * 3)
                let tint = random()
                coordinates.set([tint, 0, tint, 0, tint, 1], strand * 6)
                strand++
            }
        }

        let geometry = new BufferGeometry()
        geometry.setAttribute('position', new BufferAttribute(positions, 3))
        geometry.setAttribute('normal', new BufferAttribute(normals, 3))
        geometry.setAttribute('strandExtension', new BufferAttribute(extensions, 3))
        geometry.setAttribute('uv', new BufferAttribute(coordinates, 2))
        geometry.computeBoundingSphere()
        geometry.boundingSphere.radius += maxExtension * (STRAND_HOVER_STRETCH + STRAND_HOVER_NUDGE + STRAND_WIND_AMOUNT)
        this.mesh.geometry.dispose()
        this.mesh.geometry = geometry
    }

    destroy() {
        this.mesh.removeFromParent()
        this.mesh.geometry.dispose()
        this.material.dispose()
    }
}
