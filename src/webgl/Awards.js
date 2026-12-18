import { LoadingManager, CanvasTexture, Group, MathUtils, Mesh, MeshBasicNodeMaterial, PlaneGeometry, SRGBColorSpace } from 'three/webgpu'
import { materialOpacity, screenUV, sin, smoothstep, uniform, uv } from 'three/tsl'
import { INTRO_REVEAL_START, INTRO_ROLL_START, INTRO_ROLL_END, AWARDS_SCROLL_END, AWARDS_EXIT_END } from '../core/homeScroll.js'
import BlurReveal from '../components/BlurReveal.js'
import { easeReveal } from '../core/revealEase.js'
import AwardLaurels from './AwardLaurels.js'

const ORIGINAL_DRUM_SCALE = 1.2
const DRUM_SCALE = ORIGINAL_DRUM_SCALE * 1.25
const DRUM_EDGE_FADE = 0.28
const FONT_SIZE = 6.4
const ROW_PITCH = 7.1
const REPEATS = 2
const TEXT_DENSITY = 24
const INTRO_ROLL_ANGLE = 1.7
const INTRO_EASE_DISTANCE = 0.16
const INTRO_AWARD_FADE_END = 0.14
const INTRO_TITLE_FADE_START = 0.68
const TITLE_REVEAL_OVERTRAVEL = 0.18
const TITLE_REVEAL_FEATHER = 0.018
const TITLE_REVEAL_TILT = 0.11
const TITLE_REVEAL_LOBES = [
    { count: 5, amplitude: 0.047, travel: -3.1 },
    { count: 9, amplitude: 0.022, travel: 4.3 }
]
const INTRO_TITLE_BLEED = 8
const INTRO_TEXTURE_DENSITY = 4
const DRUM_DEPTH = .78
const MAIN_SCALE = .7
const INTRO_TITLE_SEGMENTS = 40
const LIST_EASE_DISTANCE = 0.24
const AWARDS_SCROLL_RESPONSE = 9
const AWARDS_SCROLL_SETTLE_DISTANCE = 0.00001
const INTRO_MAX_SCROLL_SPEED = 0.8
const LIST_MAX_SCROLL_SPEED = 1.6
const INTRO_ANGULAR_SPEED = INTRO_ROLL_ANGLE / (INTRO_ROLL_END - INTRO_ROLL_START - INTRO_EASE_DISTANCE / 2)
const LIST_SCROLL_DISTANCE = AWARDS_SCROLL_END - INTRO_ROLL_END
const LIST_SPEED_INCREASE = (2 * Math.PI - INTRO_ANGULAR_SPEED * LIST_SCROLL_DISTANCE) / (LIST_SCROLL_DISTANCE - LIST_EASE_DISTANCE / 2)
const COMPOSITION_WIDTH = 132
const SCENE_DEPTH = 4000

let easedTravel = (distance, easeDistance) => distance < easeDistance
    ? distance ** 2 / (2 * easeDistance) : distance - easeDistance / 2

export default class Awards {
    constructor(element, { stage, haloTimeline, getScroll, settings, preloader }) {
        this.element = element
        this.stage = stage
        this.timeline = haloTimeline
        this.getScroll = getScroll
        this.title = element.querySelector('.awards__title')
        this.preloader = preloader
        this.captions = settings ? [...element.querySelectorAll('.awards__caption')].map(block => new BlurReveal(block, settings.reveal)) : []
        this.captionIndex = -1
        this.titleReveal = uniform(0)
        this.drumRows = []
        this.reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
        this.group = new Group()
        this.drum = new Group()
        this.drum.scale.setScalar(DRUM_SCALE)
        this.drumFrame = new Group()
        this.drumFrame.add(this.drum)
        this.group.add(this.drumFrame)
        this.group.visible = false
        this.laurels = new AwardLaurels(stage, this.group, SCENE_DEPTH, this.reducedMotion)
        this.textures = []
        this.drumFadeCenter = uniform(0.5)
        this.drumFadeHalfHeight = uniform(0.5)
        this.drumOpacity = uniform(0)
    }

    setup() {
        this.stage.scene.add(this.group)
        this.stage.add(this)
        this.resize()
        let leavesReady = new Promise(resolve => this.laurels.setup(new LoadingManager(resolve)))
        this.captions.forEach(animation => animation.setup())
        let ready = Promise.allSettled([
            leavesReady,
            document.fonts.load('500 64px "RT Obligat Radiance"'),
            document.fonts.load('200 120px "Editorial New"')
        ]).then(() => {
            if (this.destroyed) return
            this.buildDrum()
            this.drum.rotation.x = this.firstAwardAngle + INTRO_ROLL_ANGLE
            if (!this.reducedMotion) this.prepareIntroTitle()
            this.group.position.copy(this.stage.camera.position)
            this.group.quaternion.copy(this.stage.camera.quaternion)
            this.group.translateZ(-SCENE_DEPTH)
            this.group.visible = true
            this.laurels.resizeShadow(this.group.scale.x)
            let compiled = this.stage.renderer.compileAsync(this.stage.scene, this.stage.camera).catch(error => console.warn('Awards shader preparation failed', error))
            if (this.introTitle) this.introTitle.visible = false
            this.group.visible = false
            return compiled
        })
        this.preloader.wait(ready)
    }

    async setupLaurelPreview(loadingManager) {
        this.stage.scene.add(this.group)
        this.laurels.reveal.value = 1
        this.laurels.setup(loadingManager)
        await document.fonts.load('500 64px "RT Obligat Radiance"')
        this.buildDrum(true)
    }

    resizeLaurelPreview() {
        this.resize()
        this.positionStage()
        let scale = this.group.scale.x
        let drumBounds = this.verticalDrumBounds(0, scale)
        this.laurels.preview(scale, drumBounds, this.drumEdgeShift(scale))
        this.group.visible = true
    }

    resize() {
        let rootRem = parseFloat(getComputedStyle(document.documentElement).fontSize)
        this.pixelScale = Math.min(rootRem, this.stage.canvas.clientWidth / COMPOSITION_WIDTH, this.stage.height / 48)
        this.titleGeometryDirty = true
        this.laurels.resize()
    }

    buildDrum(measureOnly = false) {
        let labels = [...this.element.querySelectorAll('li')]
        let step = 2 * Math.PI / (labels.length * REPEATS)
        this.firstAwardAngle = 3 * step
        this.exitAngle = Math.PI + step
        let radius = ROW_PITCH / step
        this.drumRadius = radius
        this.drumTextHalfWidth = 0
        let distanceToEdge = this.drumFadeHalfHeight.sub(screenUV.y.sub(this.drumFadeCenter).abs())
            .div(this.drumFadeHalfHeight.max(0.0001))
        let fade = smoothstep(0, DRUM_EDGE_FADE, distanceToEdge)
        let ink = getComputedStyle(this.element).color
        labels.forEach((label, index) => {
            let canvas = document.createElement('canvas')
            canvas.width = 1536
            canvas.height = Math.ceil(ROW_PITCH * TEXT_DENSITY)
            let context = canvas.getContext('2d')
            context.font = '500 ' + FONT_SIZE * TEXT_DENSITY + 'px "RT Obligat Radiance", sans-serif'
            this.drumTextHalfWidth = Math.max(this.drumTextHalfWidth, context.measureText(label.textContent).width / (2 * TEXT_DENSITY))
            if (measureOnly) return
            context.textAlign = 'center'
            context.textBaseline = 'middle'
            context.fillStyle = ink
            context.fillText(label.textContent, canvas.width / 2, canvas.height / 2)
            let texture = new CanvasTexture(canvas)
            texture.colorSpace = SRGBColorSpace
            // Preserve horizontal stroke detail as the drum compresses each row vertically.
            texture.anisotropy = this.stage.renderer.getMaxAnisotropy()
            this.stage.renderer.initTexture(texture)
            this.textures.push(texture)
            let material = new MeshBasicNodeMaterial({ map: texture, transparent: true, depthWrite: false })
            material.opacityNode = materialOpacity.mul(fade).mul(this.drumOpacity)
            let geometry = new PlaneGeometry(canvas.width / TEXT_DENSITY, ROW_PITCH, 1, 12)
            let positions = geometry.attributes.position
            for (let vertex = 0; vertex < positions.count; vertex++) {
                let angle = positions.getY(vertex) / radius
                positions.setY(vertex, radius * Math.sin(angle))
                positions.setZ(vertex, radius * Math.cos(angle))
            }
            geometry.computeBoundingSphere()
            for (let repeat = 0; repeat < REPEATS; repeat++) {
                let row = new Mesh(geometry, material)
                row.rotation.x = (index + repeat * labels.length - 3) * step
                this.drum.add(row)
                let angle = (index + repeat * labels.length) * step
                let lastPass = angle <= Math.PI / 2 ? angle + 2 * Math.PI : angle
                this.drumRows.push({ row, repeated: repeat > 0, hideAt: lastPass + Math.PI })
            }
        })
    }

    drumEdgeShift(groupScale) {
        if (!this.drumTextHalfWidth) return 0
        let projectedEdge = drumScale => this.drumTextHalfWidth * drumScale
            / (1 - this.drumRadius * drumScale * groupScale / SCENE_DEPTH)
        return projectedEdge(DRUM_SCALE) - projectedEdge(ORIGINAL_DRUM_SCALE)
    }

    verticalDrumBounds(center, scale) {
        if (!this.drumRadius) return null
        let radius = this.drumRadius * DRUM_SCALE * scale
        let denominator = SCENE_DEPTH ** 2 - (radius * this.drumFrame.scale.z) ** 2
        let tangent = radius * Math.sqrt(denominator + (center * this.drumFrame.scale.z) ** 2)
        return {
            top: (center * SCENE_DEPTH + tangent) / denominator,
            bottom: (center * SCENE_DEPTH - tangent) / denominator
        }
    }

    prepareIntroTitle() {
        let viewportHeight = 2 * SCENE_DEPTH * Math.tan(MathUtils.degToRad(this.stage.camera.fov / 2))
        this.group.scale.setScalar(viewportHeight * this.pixelScale / this.stage.height)
        this.buildIntroTitle(viewportHeight, this.group.scale.x)
    }

    buildIntroTitle(viewportHeight, scale) {
        this.removeIntroTitle()
        let bounds = this.title.getBoundingClientRect()
        let viewport = this.title.closest('.awards__stage').getBoundingClientRect()
        let width = bounds.width + 2 * INTRO_TITLE_BLEED
        let height = bounds.height + 2 * INTRO_TITLE_BLEED
        if (!bounds.width || !bounds.height || !viewport.width) return
        let canvas = document.createElement('canvas')
        let density = Math.min(INTRO_TEXTURE_DENSITY, 4096 / Math.max(width, height))
        canvas.width = Math.ceil(width * density)
        canvas.height = Math.ceil(height * density)
        let context = canvas.getContext('2d')
        if (!context) return
        context.scale(canvas.width / width, canvas.height / height)
        for (let line of this.title.children) {
            let style = getComputedStyle(line)
            let baseline = line.lastElementChild.getBoundingClientRect().top - bounds.top + INTRO_TITLE_BLEED
            let tracking = parseFloat(style.letterSpacing) || 0
            context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
            context.fillStyle = style.color
            if ('letterSpacing' in context) {
                context.letterSpacing = `${tracking}px`
                context.textAlign = 'center'
                context.fillText(line.textContent, width / 2, baseline)
            } else {
                let letters = [...line.textContent]
                context.textAlign = 'left'
                let position = (width - context.measureText(line.textContent).width - tracking * letters.length) / 2
                for (let [index, letter] of letters.entries()) {
                    context.fillText(letter, position, baseline)
                    let nextLetter = letters[index + 1] ?? ''
                    position += context.measureText(letter + nextLetter).width - context.measureText(nextLetter).width + tracking
                }
            }
        }

        let geometry = new PlaneGeometry(width, height, 1, INTRO_TITLE_SEGMENTS)
        let positions = geometry.attributes.position
        let verticalCenter = viewport.top + viewport.height / 2 - (bounds.top + bounds.height / 2)
        let horizontalCenter = bounds.left + bounds.width / 2 - (viewport.left + viewport.width / 2)
        let slopePerPixel = viewportHeight / (viewport.height * SCENE_DEPTH)
        let furthestSlope = (Math.abs(verticalCenter) + height / 2) * slopePerPixel
        let radius = Math.max(this.drumRadius * DRUM_SCALE, SCENE_DEPTH * furthestSlope / (scale * Math.hypot(1, furthestSlope)))
        // Intersect camera rays with the front of the drum to match the DOM title at handoff.
        for (let vertex = 0; vertex < positions.count; vertex++) {
            let slope = (verticalCenter + positions.getY(vertex)) * slopePerPixel
            let intercept = slope * SCENE_DEPTH / scale
            let unitSlope = 1 + slope ** 2
            let depth = (slope * intercept + Math.sqrt(Math.max(0, radius ** 2 * unitSlope - intercept ** 2))) / unitSlope
            let horizontal = (horizontalCenter + positions.getX(vertex)) * slopePerPixel * (SCENE_DEPTH / scale - depth)
            positions.setXYZ(vertex, horizontal / DRUM_SCALE, (intercept - slope * depth) / DRUM_SCALE, depth / DRUM_SCALE)
        }
        geometry.computeBoundingSphere()
        let texture = new CanvasTexture(canvas)
        texture.colorSpace = SRGBColorSpace
        this.stage.renderer.initTexture(texture)
        let material = new MeshBasicNodeMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false })
        let vertical = uv().y.oneMinus()
        let front = this.titleReveal.mul(1 + 2 * TITLE_REVEAL_OVERTRAVEL).sub(TITLE_REVEAL_OVERTRAVEL)
            .add(vertical.sub(0.5).mul(TITLE_REVEAL_TILT))
        for (let { count, amplitude, travel } of TITLE_REVEAL_LOBES) {
            let phase = vertical.mul(count).add(this.titleReveal.mul(travel)).mul(2 * Math.PI)
            front = front.add(sin(phase).mul(amplitude))
        }
        let mask = smoothstep(-TITLE_REVEAL_FEATHER, TITLE_REVEAL_FEATHER, front.sub(uv().x))
        material.opacityNode = materialOpacity.mul(mask)
        this.introTitle = new Mesh(geometry, material)
        this.introTitle.rotation.x = -this.firstAwardAngle - INTRO_ROLL_ANGLE
        this.introTitle.renderOrder = 1
        this.introTitle.frustumCulled = false
        this.drum.add(this.introTitle)
        this.titleGeometryDirty = false
    }

    removeIntroTitle() {
        if (!this.introTitle) return
        this.introTitle.removeFromParent()
        this.introTitle.geometry.dispose()
        this.introTitle.material.map.dispose()
        this.introTitle.material.dispose()
        this.introTitle = null
    }

    updateIntro(progress, viewportHeight, scale) {
        let reveal = MathUtils.clamp((progress - INTRO_REVEAL_START) / (INTRO_ROLL_START - INTRO_REVEAL_START), 0, 1)
        this.titleReveal.value = easeReveal(reveal)
        this.laurels.reveal.value = this.reducedMotion ? 1 : MathUtils.smoothstep(reveal, 0, 1)
        let travel = Math.max(0, progress - INTRO_ROLL_START)
        let intro = progress >= INTRO_ROLL_END ? 1 : easedTravel(travel, INTRO_EASE_DISTANCE) * INTRO_ANGULAR_SPEED / INTRO_ROLL_ANGLE
        let showTitle = reveal > 0 && intro < 1 && !this.reducedMotion
        if (showTitle && this.titleGeometryDirty) this.buildIntroTitle(viewportHeight, scale)
        if (this.introTitle) {
            this.introTitle.visible = showTitle
            this.introTitle.material.opacity = 1 - easeReveal(MathUtils.clamp((intro - INTRO_TITLE_FADE_START) / (1 - INTRO_TITLE_FADE_START), 0, 1))
        }
        if (this.reducedMotion) this.title.style.opacity = this.titleReveal.value * (1 - intro)
        this.showCaption(progress < 0 || this.previous > AWARDS_SCROLL_END ? -1 : intro < .15 ? 0 : 1)
        return intro
    }

    showCaption(index) {
        if (this.captionIndex === index) return
        let previous = this.captions[this.captionIndex]
        previous?.playOut()
        this.captionIndex = index
        let next = this.captions[index]
        if (!next) return
        next.element.style.opacity = 1
        next.playIn(previous ? previous.settings.outDuration : 0)
    }

    positionStage() {
        let camera = this.stage.camera
        let viewportHeight = 2 * SCENE_DEPTH * Math.tan(MathUtils.degToRad(camera.fov / 2))
        this.group.position.copy(camera.position)
        this.group.quaternion.copy(camera.quaternion)
        this.group.translateZ(-SCENE_DEPTH)
        this.group.scale.setScalar(viewportHeight * this.pixelScale / this.stage.height)
        return viewportHeight
    }

    update(delta) {
        let progress = this.getScroll() - this.timeline.sections.awards
        this.timeline.inAwards = progress >= 0 && progress <= AWARDS_EXIT_END
        let travel = progress - (this.previous ?? progress)
        this.previous = progress
        if (!(progress > -1 && progress < AWARDS_EXIT_END)) {
            if (this.group.visible) {
                this.title.style.opacity = 0
                this.showCaption(-1)
            }
            this.group.visible = false
            this.choreographyProgress = progress
            return
        }
        let previousChoreography = this.choreographyProgress ?? progress
        let targetChoreography = MathUtils.damp(previousChoreography, progress, AWARDS_SCROLL_RESPONSE, delta)
        let speedBlend = MathUtils.smoothstep(previousChoreography, INTRO_ROLL_END, INTRO_ROLL_END + LIST_EASE_DISTANCE)
        let maxStep = MathUtils.lerp(INTRO_MAX_SCROLL_SPEED, LIST_MAX_SCROLL_SPEED, speedBlend) * delta
        this.choreographyProgress = previousChoreography + MathUtils.clamp(targetChoreography - previousChoreography, -maxStep, maxStep)
        if (Math.abs(progress - this.choreographyProgress) < AWARDS_SCROLL_SETTLE_DISTANCE) this.choreographyProgress = progress
        this.group.visible = this.choreographyProgress >= INTRO_REVEAL_START
        let exitProgress = MathUtils.smoothstep(progress, AWARDS_SCROLL_END, AWARDS_EXIT_END)
        let viewportHeight = this.positionStage()
        let scale = this.group.scale.x
        let intro = this.drumRadius ? this.updateIntro(this.choreographyProgress, viewportHeight, scale) : 0
        scale *= MathUtils.lerp(1, MAIN_SCALE, intro)
        this.group.scale.setScalar(scale)
        this.drumFrame.scale.z = MathUtils.lerp(1, DRUM_DEPTH, intro)
        let listTravel = MathUtils.clamp(this.choreographyProgress - INTRO_ROLL_END, 0, LIST_SCROLL_DISTANCE)
        let listRotation = INTRO_ANGULAR_SPEED * listTravel
            + LIST_SPEED_INCREASE * easedTravel(listTravel, LIST_EASE_DISTANCE)
            + (this.exitAngle ?? 0) * exitProgress
        this.drumOpacity.value = easeReveal(Math.min(1, intro / INTRO_AWARD_FADE_END))
        this.drum.rotation.x = this.drumRadius ? this.firstAwardAngle + (1 - intro) * INTRO_ROLL_ANGLE - listRotation : 0
        // Retire rows behind the drum so no new text rolls in from below.
        for (let { row, repeated, hideAt } of this.drumRows) {
            row.visible = (!repeated || listRotation >= Math.PI / 2) && listRotation < hideAt
        }
        let drumBounds = this.verticalDrumBounds(0, scale)
        if (drumBounds) {
            let screenScale = SCENE_DEPTH / viewportHeight
            this.drumFadeCenter.value = 0.5 - (drumBounds.top + drumBounds.bottom) * screenScale / 2
            this.drumFadeHalfHeight.value = (drumBounds.top - drumBounds.bottom) * screenScale / 2
        }
        this.laurels.update(delta, {
            progress, travel, scale, intro, exitProgress, drumBounds, edgeShift: this.drumEdgeShift(scale)
        })
    }

    destroy() {
        this.captions.forEach(animation => animation.destroy())
        if (this.timeline) this.timeline.inAwards = false
        this.destroyed = true
        this.removeIntroTitle()
        this.stage.remove(this)
        this.group.removeFromParent()
        this.laurels.destroy()
        let resources = new Set(this.textures)
        this.group.traverse(node => {
            if (node.isInstancedMesh) node.dispose()
            if (node.isMesh) { resources.add(node.geometry); resources.add(node.material) }
        })
        resources.forEach(resource => resource.dispose())
    }
}
