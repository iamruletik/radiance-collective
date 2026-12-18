import {
    BufferAttribute, BufferGeometry, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry,
    MathUtils, Matrix4, Mesh, NodeMaterial, PerspectiveCamera, PlaneGeometry, RendererUtils, RenderTarget, Scene, Vector2, Vector3
} from 'three/webgpu'
import { attribute, float, fract, fwidth, mix, positionLocal, smoothstep, texture, uniform, uv, varying, vec2, vec3, vec4 } from 'three/tsl'

const TURN = Math.PI * 2
const RADIUS = 3.22
const TUBE = .71
const CAMERA_ELEVATION = .3867
const VIEW_DIRECTION = new Vector3(0, Math.sin(CAMERA_ELEVATION), Math.cos(CAMERA_ELEVATION))
const CAMERA_DISTANCE = Math.max(5.096, (RADIUS + TUBE) * 1.4136) / .48
const DESIGN_WIDTH = 1440
const DESIGN_HEIGHT = 800
const DESIGN_DIAMETER = 804
const SECTION_POINTS = 64
const SECTION_PROFILE = Array.from({ length: SECTION_POINTS }, (_, index) => {
    let latitude = index / SECTION_POINTS * TURN
    return { distance: RADIUS + TUBE * Math.cos(latitude), height: TUBE * Math.sin(latitude) }
})
const SEGMENTS = 256
const TARGET_BLEED = 0.75

function surface(longitude, latitude, radius = TUBE) {
    let distance = RADIUS + radius * Math.cos(latitude)
    return new Vector3(distance * Math.cos(longitude), radius * Math.sin(latitude), distance * Math.sin(longitude))
}

function silhouette(longitude, side) {
    let horizontal = VIEW_DIRECTION.z * Math.sin(longitude) - RADIUS / CAMERA_DISTANCE
    let latitude = Math.atan2(VIEW_DIRECTION.y, horizontal) + side * Math.acos(TUBE / CAMERA_DISTANCE / Math.hypot(horizontal, VIEW_DIRECTION.y))
    return surface(longitude, latitude)
}

function curve(pointAt, periods = 1, count = SEGMENTS) {
    return { pointAt, periods, count }
}

function strokeGeometry(curves) {
    let starts = [], ends = [], phases = []
    for (let { pointAt, periods, count } of curves) {
        let previous = pointAt(0)
        for (let index = 1; index <= count; index++) {
            let next = pointAt(index / count * TURN)
            starts.push(previous.x, previous.y, previous.z)
            ends.push(next.x, next.y, next.z)
            phases.push((index - 1) / count * periods, index / count * periods)
            previous = next
        }
    }
    let geometry = new InstancedBufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(new Float32Array([0,-1,0, 1,-1,0, 1,1,0, 0,1,0]), 3))
    geometry.setIndex([0, 1, 2, 2, 3, 0])
    geometry.setAttribute('strokeStart', new InstancedBufferAttribute(new Float32Array(starts), 3))
    geometry.setAttribute('strokeEnd', new InstancedBufferAttribute(new Float32Array(ends), 3))
    geometry.setAttribute('strokePhase', new InstancedBufferAttribute(new Float32Array(phases), 2))
    geometry.instanceCount = starts.length / 3
    return geometry
}

export default class AboutTorus {
    constructor(stage) {
        this.stage = stage
        this.group = new Group()
        this.group.visible = false
        this.diagramScene = new Scene()
        this.target = new RenderTarget(1, 1)
        this.planeCenter = uniform(new Vector2())
        this.planeSize = uniform(new Vector2())
        this.needsRender = true
        this.camera = new PerspectiveCamera()
        this.projection = uniform(new Matrix4())
        this.diagramProjection = uniform(new Matrix4())
        this.orbitProjection = uniform(new Matrix4())
        this.resolution = uniform(new Vector2())
        this.width = uniform(1)
        this.dashPhase = uniform(0)
        this.angle = 0
        this.rotation = new Matrix4()
        this.sections = new Map()
        this.projectedSections = new Map()
        this.projectedPoint = new Vector3()
    }

    setup(angles) {
        this.camera.position.copy(VIEW_DIRECTION).multiplyScalar(CAMERA_DISTANCE)
        this.camera.lookAt(0, 0, 0)
        this.camera.updateMatrixWorld()
        this.camera.aspect = DESIGN_WIDTH / DESIGN_HEIGHT
        this.camera.fov = MathUtils.radToDeg(2 * Math.atan(DESIGN_HEIGHT / (2 * (804 / (2 * 3.61)) * CAMERA_DISTANCE)))
        this.camera.near = CAMERA_DISTANCE - 2 * (RADIUS + TUBE)
        this.camera.far = CAMERA_DISTANCE + 2 * (RADIUS + TUBE)
        this.camera.coordinateSystem = this.stage.camera.coordinateSystem
        this.camera.updateProjectionMatrix()
        this.outline = Array.from({ length: 513 }, (_, index) => silhouette(index / 512 * TURN, -1).project(this.camera))
        let xs = this.outline.map(point => point.x * DESIGN_WIDTH / 2)
        let ys = this.outline.map(point => -point.y * DESIGN_HEIGHT / 2)
        this.camera.zoom = Math.min(DESIGN_DIAMETER * (RADIUS + TUBE) / 3.61 / (Math.max(...xs) - Math.min(...xs)), 620 / (Math.max(...ys) - Math.min(...ys)))
        this.centerOffset = (Math.min(...ys) + Math.max(...ys)) / 2 * this.camera.zoom - 12
        this.camera.updateProjectionMatrix()

        //Depth Surface
        let vertices = [], indices = []
        for (let row = 0; row <= 128; row++) {
            for (let column = 0; column <= 384; column++) {
                let point = surface(column / 384 * TURN, row / 128 * TURN)
                vertices.push(point.x, point.y, point.z)
                if (!row || !column) continue
                let end = row * 385 + column
                indices.push(end - 386, end - 385, end, end - 386, end, end - 1)
            }
        }
        let geometry = new BufferGeometry()
        geometry.setAttribute('position', new BufferAttribute(new Float32Array(vertices), 3))
        geometry.setIndex(indices)
        let depth = new NodeMaterial()
        depth.vertexNode = this.diagramProjection.mul(vec4(positionLocal, 1))
        depth.fragmentNode = vec4(0)
        Object.assign(depth, { side: DoubleSide, colorWrite: false, polygonOffset: true, polygonOffsetFactor: 4, polygonOffsetUnits: 4 })
        this.addMesh(geometry, depth, 0)

        let grid = []
        for (let index = 0; index < 16; index++) grid.push(curve(angle => surface(angle, index / 16 * TURN)))
        for (let index = 0; index < 39; index++) grid.push(curve(angle => surface(index / 39 * TURN, angle)))
        this.stroke(grid, { opacity: .1, order: 1 })
        let phaseStep = TURN / 4

        let horizontal = -VIEW_DIRECTION.z - RADIUS / CAMERA_DISTANCE
        let firstLatitude = Math.atan2(VIEW_DIRECTION.y, horizontal) - Math.acos(TUBE / CAMERA_DISTANCE / Math.hypot(horizontal, VIEW_DIRECTION.y))
        this.firstLatitude = MathUtils.euclideanModulo(firstLatitude, phaseStep)
        let dashed = Array.from({ length: 4 }, (_, index) => {
            let latitude = index * phaseStep + MathUtils.euclideanModulo(firstLatitude, phaseStep)
            return curve(angle => surface(angle, latitude), Math.round(TURN * (RADIUS + TUBE * Math.cos(latitude)) * 9.68))
        })
        this.stroke(dashed, { opacity: .42, dashed: true, order: 2 })
        this.stroke([-1, 1].map(side => curve(angle => silhouette(angle, side), 1, 768)), { order: 3 })
        for (let [name, fraction] of Object.entries(angles)) {
            let longitude = fraction * TURN
            let section = this.stroke([curve(angle => surface(longitude, angle))], { moving: true, depthTest: false, order: 4 })
            this.sections.set(name, section)
            this.projectedSections.set(fraction, {
                outline: SECTION_PROFILE.map(() => ({})),
                markers: Array.from({ length: 4 }, (_, index) => {
                    let latitude = this.firstLatitude + index * TURN / 4
                    return { latitude, cosine: Math.cos(latitude), sine: Math.sin(latitude) }
                })
            })
            this.stroke([curve(angle => surface(longitude, angle, RADIUS), Math.round(TURN * RADIUS * 9.68), 384)], { moving: true, dashed: true, duty: .7, order: 4 })
        }
        let material = new NodeMaterial()
        material.vertexNode = vec4(positionLocal.xy.mul(this.planeSize).add(this.planeCenter), .5, 1)
        material.fragmentNode = texture(this.target.texture, uv().flipY())
        Object.assign(material, { transparent: true, depthTest: false, depthWrite: false })
        this.plane = new Mesh(new PlaneGeometry(2, 2), material)
        this.plane.frustumCulled = false
        this.plane.onAfterRender = () => { this.rendered = true }
        this.group.add(this.plane)
        this.stage.scene.add(this.group)
    }

    addMesh(geometry, material, order) {
        let mesh = new Mesh(geometry, material)
        mesh.renderOrder = order
        mesh.frustumCulled = false
        this.diagramScene.add(mesh)
        return mesh
    }

    stroke(curves, { opacity = 1, moving = false, dashed = false, duty = .6, depthTest = true, order }) {
        let matrix = moving ? this.orbitProjection : this.diagramProjection
        let start = matrix.mul(vec4(attribute('strokeStart', 'vec3'), 1))
        let end = matrix.mul(vec4(attribute('strokeEnd', 'vec3'), 1))
        let direction = end.xy.div(end.w).sub(start.xy.div(start.w)).mul(this.resolution)
        let normal = vec2(direction.y.negate(), direction.x).div(direction.length().max(.00001))
        let clip = mix(start, end, positionLocal.x)
        let edge = positionLocal.y.mul(this.width.add(1).mul(.5))
        let material = new NodeMaterial()
        material.vertexNode = vec4(clip.xy.add(normal.mul(edge).mul(2).div(this.resolution).mul(clip.w)), clip.zw)
        let alpha = smoothstep(this.width.sub(1).mul(.5), this.width.add(1).mul(.5), varying(edge).abs()).oneMinus().mul(opacity)
        if (dashed) {
            let phases = attribute('strokePhase', 'vec2')
            let phase = varying(mix(phases.x, phases.y, positionLocal.x)).add(this.dashPhase)
            let cycle = fract(phase)
            let feather = fwidth(phase).max(.001)
            alpha = alpha.mul(smoothstep(0, feather, cycle)).mul(smoothstep(float(duty).sub(feather), duty, cycle).oneMinus())
        }
        material.fragmentNode = vec4(vec3(0), alpha)
        Object.assign(material, { side: DoubleSide, transparent: true, depthWrite: false, depthTest })
        return this.addMesh(strokeGeometry(curves), material, order)
    }

    layout(bounds, viewport, delta, orbit) {
        let mobile = bounds.width <= 760
        let sceneScale = mobile ? 1.67 * Math.min(1, 402 * 1.35 / bounds.width) : .73
        this.scale = Math.min(bounds.width / DESIGN_WIDTH, bounds.height / DESIGN_HEIGHT) * sceneScale
        let bleed = bounds.height * TARGET_BLEED
        let renderWidth = bounds.width + bleed * 2
        let renderHeight = bounds.height + bleed * 2
        let pixelRatio = this.stage.renderer.getPixelRatio()
        let targetWidth = Math.max(1, Math.round(renderWidth * pixelRatio))
        let targetHeight = Math.max(1, Math.round(renderHeight * pixelRatio))
        if (targetWidth !== this.target.width || targetHeight !== this.target.height) {
            this.target.setSize(targetWidth, targetHeight)
            this.needsRender = true
        }
        this.resolution.value.set(renderWidth, renderHeight)
        this.planeSize.value.set(renderWidth / viewport.width, renderHeight / viewport.height)
        this.planeCenter.value.set(
            2 * (bounds.left - viewport.left + bounds.width / 2) / viewport.width - 1,
            1 - 2 * (bounds.top - viewport.top + bounds.height / 2) / viewport.height
        )
        this.width.value = Math.max(.838 * this.scale, .55)
        if (orbit) {
            this.needsRender = true
            this.angle = (this.angle + Math.min(delta, .05) * .035) % TURN
            this.dashPhase.value = (this.dashPhase.value + Math.min(delta, .05) * .75) % 1
        }
        this.projection.value.makeScale(DESIGN_WIDTH * this.scale / bounds.width, DESIGN_HEIGHT * this.scale / bounds.height, 1)
        this.projection.value.setPosition(20 * this.scale / bounds.width, 2 * this.centerOffset * this.scale / bounds.height, 0)
        this.projection.value.multiply(this.camera.projectionMatrix).multiply(this.camera.matrixWorldInverse)
        this.diagramProjection.value.makeScale(bounds.width / renderWidth, bounds.height / renderHeight, 1)
        this.diagramProjection.value.multiply(this.projection.value)
        this.rotation.makeRotationY(-this.angle)
        this.orbitProjection.value.copy(this.diagramProjection.value).multiply(this.rotation)
    }

    render(renderer) {
        if (!this.group.visible || !this.needsRender) return
        this.savedState = RendererUtils.resetRendererState(renderer, this.savedState)
        try {
            renderer.setRenderTarget(this.target)
            renderer.setClearColor(0x000000, 0)
            renderer.autoClear = true
            renderer.render(this.diagramScene, this.camera)
            this.needsRender = false
        } finally {
            RendererUtils.restoreRendererState(renderer, this.savedState)
        }
    }

    projectSection(fraction, bounds) {
        let angle = fraction * TURN + this.angle
        let section = this.projectedSections.get(fraction)
        let cosine = Math.cos(angle), sine = Math.sin(angle)
        let project = (target, distance, height) => {
            let point = this.projectedPoint.set(distance * cosine, height, distance * sine).applyMatrix4(this.projection.value)
            target.x = (point.x + 1) * bounds.width / 2
            target.y = (1 - point.y) * bounds.height / 2
            target.depth = point.z
        }
        for (let index = 0; index < SECTION_POINTS; index++) {
            let profile = SECTION_PROFILE[index]
            project(section.outline[index], profile.distance, profile.height)
        }
        let horizontal = VIEW_DIRECTION.z * sine - RADIUS / CAMERA_DISTANCE
        for (let marker of section.markers) {
            project(marker, RADIUS + TUBE * marker.cosine, TUBE * marker.sine)
            marker.visible = horizontal * marker.cosine + VIEW_DIRECTION.y * marker.sine > TUBE / CAMERA_DISTANCE
        }
        section.depth = section.outline[0].depth
        return section
    }

    projectLabel(fraction, bounds, labelWidth = 0) {
        let angle = fraction * TURN + this.angle
        let point = surface(angle, 0).applyMatrix4(this.projection.value)
        let x = (point.x + 1) * bounds.width / 2
        let y = (1 - point.y) * bounds.height / 2
        x += Math.tanh(Math.cos(angle) * 4) * (labelWidth / 2 + 22 * this.scale)
        y += (Math.sin(angle) * 18 - 5) * this.scale
        let facing = MathUtils.clamp((VIEW_DIRECTION.z * Math.sin(angle) - RADIUS / CAMERA_DISTANCE) / .25, 0, 1)
        if (facing < 1) {
            let nearestTop = Infinity
            for (let point of this.outline) {
                let outlineX = bounds.width / 2 + (10 + point.x * DESIGN_WIDTH / 2 * this.camera.zoom) * this.scale
                let outlineY = bounds.height / 2 - (this.centerOffset + point.y * DESIGN_HEIGHT / 2 * this.camera.zoom) * this.scale
                let gap = Math.max(0, Math.abs(x - outlineX) - labelWidth / 2 - 4 * this.scale)
                nearestTop = Math.min(nearestTop, outlineY + gap * gap / (24 * this.scale))
            }
            y -= Math.max(0, y - nearestTop + 19 * this.scale) * (1 - facing * facing * (3 - 2 * facing))
        }
        return { x, y }
    }

    highlight(name) {
        this.needsRender = true
        for (let [key, mesh] of this.sections) mesh.renderOrder = key === name ? 5 : 4
    }

    destroy() {
        this.stage.scene.remove(this.group)
        this.target.dispose()
        for (let mesh of [...this.diagramScene.children, ...this.group.children]) {
            mesh.geometry.dispose()
            mesh.material.dispose()
        }
    }
}

