import { Matrix4, Vector3 } from 'three/webgpu'

const APERTURE_POINTS = 64
const TUBE_SLICES = 32
const TUBE_PROFILE = Array.from({ length: TUBE_SLICES + 1 }, (_, index) => {
    let angle = Math.PI * index / TUBE_SLICES
    return { depth: Math.cos(angle), inset: Math.sin(angle) }
})
const APERTURE_DIRECTIONS = Array.from({ length: APERTURE_POINTS }, (_, index) => {
    let angle = 2 * Math.PI * index / APERTURE_POINTS
    return { along: Math.cos(angle), across: Math.sin(angle) }
})

export default class Clients {
    constructor(element, { stage, halo, haloTimeline, getScroll }) {
        this.element = element
        this.mask = element.querySelector('.clients__stage')
        this.items = [...element.querySelectorAll('.clients__item')]
        this.stage = stage
        this.mesh = halo.mesh
        this.haloTimeline = haloTimeline
        this.getScroll = getScroll
        this.cameraInHalo = new Vector3()
        this.point = new Vector3()
        this.projection = new Matrix4()
        this.sliceCenters = new Float64Array(TUBE_PROFILE.length)
        this.sliceRadii = new Float64Array(TUBE_PROFILE.length)
        this.clipPoints = new Array(APERTURE_POINTS)
        this.active = -1
    }

    setup() {
        this.measureRange()
        this.stage.add(this)
    }

    measureRange() {
        let [start, end] = this.haloTimeline.range('clients', 'clients')
        if (end !== this.end) this.element.style.setProperty('--clients-length', end + 1)
        this.start = start
        this.end = end
    }

    setActive(index) {
        if (index === this.active) return
        this.items[this.active]?.classList.remove('is-active')
        this.items[index]?.classList.add('is-active')
        this.active = index
        if (index === -1) this.mask.style.removeProperty('--clients-aperture')
    }

    projectAperture() {
        let { radius, tube } = this.mesh.geometry.parameters ?? {}
        if (!(radius > tube && tube > 0)) return
        let camera = this.stage.camera
        camera.updateWorldMatrix(true, false)
        this.mesh.updateWorldMatrix(true, false)
        this.projection.copy(this.mesh.matrixWorld).invert()
        this.cameraInHalo.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(this.projection)
        let { x, y, z } = this.cameraInHalo
        let distance = Math.hypot(x, y)
        let depth = Math.abs(z)
        if (depth <= tube) return
        let axisX = distance ? x / distance : 1
        let axisY = distance ? y / distance : 0

        // A ray stays in the opening if it passes through the inner disk at every depth of the tube.
        let near = -Infinity
        let far = Infinity
        for (let index = 0; index < TUBE_PROFILE.length; index++) {
            let slice = TUBE_PROFILE[index]
            let sliceDepth = slice.depth * tube
            let projectionScale = depth / (depth - sliceDepth)
            let center = -distance * sliceDepth / (depth - sliceDepth)
            let diskRadius = (radius - slice.inset * tube) * projectionScale
            this.sliceCenters[index] = center
            this.sliceRadii[index] = diskRadius
            near = Math.max(near, center - diskRadius)
            far = Math.min(far, center + diskRadius)
        }
        if (far <= near) return

        let center = (near + far) / 2
        this.projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(this.mesh.matrixWorld)
        let viewport = this.stage.canvas.getBoundingClientRect()
        let maskBounds = this.mask.getBoundingClientRect()
        for (let [index, direction] of APERTURE_DIRECTIONS.entries()) {
            let edge = Infinity
            for (let slice = 0; slice < TUBE_PROFILE.length; slice++) {
                let offset = this.sliceCenters[slice] - center
                let diskRadius = this.sliceRadii[slice]
                let across = offset * direction.across
                let reach = offset * direction.along + Math.sqrt(Math.max(0, diskRadius ** 2 - across ** 2))
                edge = Math.min(edge, reach)
            }
            let along = center + edge * direction.along
            let across = edge * direction.across
            this.point.set(along * axisX - across * axisY, along * axisY + across * axisX, 0).applyMatrix4(this.projection)
            let screenX = viewport.left - maskBounds.left + (1 + this.point.x) * viewport.width / 2
            let screenY = viewport.top - maskBounds.top + (1 - this.point.y) * viewport.height / 2
            this.clipPoints[index] = `${screenX.toFixed(2)}px ${screenY.toFixed(2)}px`
        }
        return `polygon(${this.clipPoints.join(',')})`
    }

    update() {
        this.measureRange()
        let sectionScroll = this.getScroll() - (this.haloTimeline.sections.clients ?? 0)
        if (sectionScroll < this.start || sectionScroll > this.end) {
            this.setActive(-1)
            return
        }
        let startRotation = this.haloTimeline.rotationAt('clients', this.start)
        let index = Math.floor((this.mesh.rotation.x - startRotation) / Math.PI)
        let aperture = this.items[index] && this.projectAperture()
        this.setActive(aperture ? index : -1)
        if (aperture) this.mask.style.setProperty('--clients-aperture', aperture)
    }

    destroy() {
        this.stage.remove(this)
        this.setActive(-1)
        this.element.style.removeProperty('--clients-length')
    }
}
