import { WebGPURenderer, PCFShadowMap, Scene, PerspectiveCamera, Vector3, Timer, MathUtils } from 'three/webgpu'

//Some browsers expose navigator.gpu but return null from getContext('webgpu'), which crashes on first render instead of falling back to WebGL2
const supportsWebGPU = async () => {
    try { return !!(await navigator.gpu?.requestAdapter()) && !!document.createElement('canvas').getContext('webgpu') }
    catch { return false }
}

//Full-frame focal length in mm to vertical field of view in degrees, across the 24mm sensor height
export const lensToFov = lens => MathUtils.radToDeg(2 * Math.atan(12 / lens))

//The one canvas: renderer, camera, frame loop. Modules added here get update(delta, elapsed) every frame,
//optionally renderBackground(renderer) to draw behind the scene, and resize()
export default class Stage {
    constructor(canvas, settings) {
        this.canvas = canvas
        this.settings = settings
        this.scene = new Scene()
        this.camera = new PerspectiveCamera(50, 1, 1, 10000) //Long lenses put anchored rings far back, the far plane must reach them
        this.camera.up.set(0, 0, -1) //Looking straight down makes the default up parallel to the view, a lookAt() singularity
        this.timer = new Timer()
        this.modules = new Set()
        this.pointer = { x: 0, y: 0 }
        this.lookTarget = new Vector3()
        this.renderScene = () => this.renderer.render(this.scene, this.camera) //Replaceable, e.g. by a post-processed look
    }

    async setup() {
        this.renderer = new WebGPURenderer({ canvas: this.canvas, alpha: true, antialias: true, powerPreference: 'high-performance', forceWebGL: !(await supportsWebGPU()) })
        this.renderer.shadowMap.enabled = true
        this.renderer.shadowMap.type = PCFShadowMap
        await this.renderer.init() //Resolves the backend before first render
        this.renderer.autoClear = false //Cleared once per frame in update(), so backgrounds can draw before the scene
        this.backend = this.renderer.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL2'
        this.timer.connect(document)
        this.refresh()
        addEventListener('resize', this.resize)
        addEventListener('pointermove', this.pointermove)
        document.documentElement.addEventListener('pointerleave', this.clearHover)
        addEventListener('blur', this.clearHover)
        await this.renderer.setAnimationLoop(this.update)
    }

    add(...modules) { modules.forEach(module => this.modules.add(module)) }
    remove(...modules) { modules.forEach(module => this.modules.delete(module)) }

    //`lens` is the default, poses with their own lens override it, see HaloTimeline.js
    refresh() {
        this.camera.fov = lensToFov(this.settings.lens)
        this.camera.position.set(0, this.settings.cameraHeight, 0)
        this.resize()
    }

    //Sized from the canvas, not innerHeight, so mobile URL bars don't resize the scene
    resize = () => {
        const { clientWidth: width, clientHeight: height } = this.canvas
        this.height = height
        this.camera.aspect = width / height
        this.camera.updateProjectionMatrix()
        this.renderer.setPixelRatio(Math.min(devicePixelRatio, this.settings.maxPixelRatio))
        this.renderer.setSize(width, height, false)
        this.modules.forEach(module => module.resize?.())
    }

    //-1..1 across the screen, y down. `mouse` tells hover effects a real cursor is there, not a touch
    clearHover = () => { this.pointer.mouse = false }

    pointermove = ({ clientX, clientY, pointerType }) => {
        this.pointer.x = clientX / innerWidth * 2 - 1
        this.pointer.y = clientY / innerHeight * 2 - 1
        this.pointer.mouse = pointerType == 'mouse'
    }

    update = (time) => {
        this.timer.update(time)
        const delta = this.timer.getDelta(), elapsed = this.timer.getElapsed()
        const { parallaxStrength, parallaxSmoothing } = this.settings

        this.lookTarget.x = MathUtils.damp(this.lookTarget.x, this.pointer.x * parallaxStrength, parallaxSmoothing, delta)
        this.lookTarget.z = MathUtils.damp(this.lookTarget.z, this.pointer.y * parallaxStrength, parallaxSmoothing, delta)
        this.camera.lookAt(this.lookTarget)

        this.modules.forEach(module => module.update(delta, elapsed))
        let idle = this.suspendRendering && !this.diagramVisible
        if (idle && this.cleared) return
        this.renderer.clear()
        this.cleared = idle
        if (this.cleared) return
        this.modules.forEach(module => module.renderBackground?.(this.renderer))
        this.renderScene()

        //Fades in once the first frame is on screen instead of popping in, see .webgl in base.css
        if (!this.shown) requestAnimationFrame(() => this.canvas.classList.add('is-visible'))
        this.shown = true
    }

    async destroy() {
        if (this.renderer?.initialized) await this.renderer.setAnimationLoop(null)
        removeEventListener('resize', this.resize)
        removeEventListener('pointermove', this.pointermove)
        document.documentElement.removeEventListener('pointerleave', this.clearHover)
        removeEventListener('blur', this.clearHover)
        this.timer.dispose()
        //Three's dispose() restarts initialization through setAnimationLoop on an uninitialized renderer.
        if (this.renderer?.initialized) await this.renderer.dispose()
    }
}
