import { Group, Mesh, PlaneGeometry, MeshBasicNodeMaterial, TextureLoader, Texture, CanvasTexture, SRGBColorSpace, DoubleSide, Vector2, Vector3, Matrix4, Raycaster, MathUtils } from 'three/webgpu'
import { uniform, uv, vec3, cos, sin, mix, positionLocal, texture } from 'three/tsl'
import { easeReveal } from '../core/revealEase.js'
import { PROJECTS, PROJECT_ASSET_PATH } from './projects.js'
import BlurReveal from '../components/BlurReveal.js'
import settings from '../settings.json'

const { smootherstep, damp, clamp, inverseLerp } = MathUtils
const TAU = Math.PI * 2

const ENTRY_ROTATION = 2.63
const EXIT_ROTATION = 2.63
const OPENING_ANGLE = -Math.PI / 2 - TAU / PROJECTS.length * 1.5 + .24
const CURSOR_INTERVAL = 300
const CURSOR_SCALE = .6
const VIDEO_MAX_WIDTH = 1280
const CAPTION_EXIT_DURATION = 170
const CAPTION_ENTER_DURATION = 240
const CAPTION_LINE_DELAY = 30
const TEXTURE_EDGE_INSET = 3
const INTRO_BOTTOM_REM = 8
const INTRO_REVEAL_PORTION = .15
const IMAGE_RETRY_DELAY = 1000
const IMAGE_MAX_ATTEMPTS = 3
const PANEL_ASPECT = 644 / 516

export default class HaloSlider {
    constructor(halo, settings, stage, getScroll) {
        this.halo = halo
        this.settings = settings
        this.stage = stage
        this.getScroll = getScroll
        this.loader = new TextureLoader()
        this.group = new Group()
        this.raycaster = new Raycaster()
        this.toLocal = new Matrix4()
        this.pointer = new Vector2()
        this.captionPoint = new Vector3()
        this.textures = []
        this.videos = []
        this.cursorFrames = []
        this.cursorIndex = -1
        this.cursorFrame = 0
        this.cursorElapsed = 0
        this.captionVersion = 0
        this.captionAnimations = []
        this.destroyed = false
        this.panels = []
        this.hovered = -1
        this.focus = 0
        this.shift = 0
    }

    setup() {
        this.maps = PROJECTS.map(project => {
            let cover = this.createMedia(project.cover)
            let hover = project.hover ? this.createMedia(project.hover) : cover
            return { cover, hover }
        })
        this.halo.mesh.add(this.group)
        this.refresh()
        this.hide()
    }

    createMedia(file) {
        let url = PROJECT_ASSET_PATH + file
        if (!file.endsWith('.mp4')) {
            let map = new Texture()
            map.colorSpace = SRGBColorSpace
            this.textures.push(map)
            this.images ??= []
            this.images.push({ url, map })
            return map
        }

        let video = document.createElement('video')
        video.muted = true
        video.loop = true
        video.playsInline = true
        video.preload = 'auto'
        video.crossOrigin = 'anonymous'
        let canvas = document.createElement('canvas')
        canvas.width = canvas.height = 1
        let context = canvas.getContext('2d', { alpha: false })
        let map = new CanvasTexture(canvas)
        map.colorSpace = SRGBColorSpace
        map.generateMipmaps = false
        map.minFilter = map.magFilter
        let media = { url, video, canvas, context, map, lastTime: -1 }
        video.addEventListener('loadeddata', () => {
            if (!this.destroyed) this.updateVideoFrame(media)
        })
        video.addEventListener('error', () => console.warn('Project video failed to load', url))
        this.videos.push(media)
        this.textures.push(map)
        return map
    }

    load() {
        if (this.loading) return this.loading
        if (this.destroyed) return Promise.reject(new Error('Project slider was destroyed'))
        this.loading = Promise.all([
            ...this.images.map(media => this.loadImage(media)),
            ...this.videos.map(media => this.loadVideo(media))
        ]).then(() => {
            this.panels.forEach(panel => this.fit(panel))
        })
        return this.loading
    }

    loadImage(media, attempt = 1) {
        return new Promise((resolve, reject) => {
            this.loader.load(media.url, loaded => {
                if (this.destroyed) {
                    loaded.dispose()
                    reject(new Error('Project slider was destroyed'))
                    return
                }
                media.map.image = loaded.image
                media.map.needsUpdate = true
                media.map.userData.ready = true
                loaded.dispose()
                this.stage.renderer.initTexture(media.map)
                resolve()
            }, undefined, error => {
                if (this.destroyed || attempt >= IMAGE_MAX_ATTEMPTS) {
                    reject(new Error(`Project image failed to load: ${media.url}`, { cause: error }))
                    return
                }
                setTimeout(() => {
                    this.loadImage(media, attempt + 1).then(resolve, reject)
                }, IMAGE_RETRY_DELAY)
            })
        })
    }

    loadVideo(media) {
        return new Promise((resolve, reject) => {
            let { video, url } = media
            let cleanup = () => {
                video.removeEventListener('loadeddata', onLoaded)
                video.removeEventListener('error', onError)
            }
            let onLoaded = () => {
                cleanup()
                try {
                    this.updateVideoFrame(media)
                    if (!media.map.userData.ready) throw new Error('The first video frame is unavailable')
                    this.stage.renderer.initTexture(media.map)
                    resolve()
                } catch (error) {
                    reject(error)
                }
            }
            let onError = () => {
                cleanup()
                reject(new Error(`Project video failed to load: ${url}`))
            }
            video.addEventListener('loadeddata', onLoaded)
            video.addEventListener('error', onError)
            video.src = url
            video.load()
        })
    }

    mount(content) {
        this.unmount()
        this.element = content.querySelector('.projects')
        if (!this.element) return
        this.intro = this.element.querySelector('.projects__intro')
        let svg = 'http://www.w3.org/2000/svg'
        this.services = document.createElementNS(svg, 'svg')
        this.servicesPath = document.createElementNS(svg, 'path')
        this.servicesPath.id = 'slide-edge'
        this.servicesPath.setAttribute('fill', 'none')
        let label = document.createElementNS(svg, 'text')
        this.servicesText = document.createElementNS(svg, 'textPath')
        this.servicesText.setAttribute('href', '#slide-edge')
        label.append(this.servicesText)
        this.services.append(this.servicesPath, label)
        this.services.setAttribute('class', 'projects__services')
        this.services.style.display = 'none'
        this.element.append(this.services)
        this.caption = this.element.querySelector('.projects__caption')
        this.introReveal = new BlurReveal(this.intro, settings.reveal)
        this.introReveal.setup()
        this.cursor = document.createElement('div')
        this.cursor.className = 'project-cursor'
        this.cursor.setAttribute('aria-hidden', 'true')
        this.cursorFrames = PROJECTS.map(project => project.cursor.map(file => {
            let image = document.createElement('img')
            image.alt = ''
            image.hidden = true
            image.src = PROJECT_ASSET_PATH + file
            image.addEventListener('load', () => {
                image.style.width = `${image.naturalWidth / 20 * CURSOR_SCALE}rem`
            }, { once: true })
            this.cursor.append(image)
            return image
        }))
        document.body.append(this.cursor)
    }

    unmount() {
        this.setHovered(-1)
        this.captionVersion++
        this.captionAnimations.forEach(animation => animation.cancel())
        this.captionAnimations = []
        this.introReveal?.destroy()
        this.introReveal = null
        this.introVisible = false
        this.services?.remove()
        this.cursor?.remove()
        this.cursor = null
        this.cursorFrames = []
        this.element = null
        this.intro = null
        this.caption = null
    }

    refresh() {
        const { height, panelGap } = this.settings
        this.clear()
        this.panels = this.maps.map(({ cover, hover }, index) => this.createPanel(cover, hover, PROJECTS[index]))
        let gap = this.halo.settings.radius * panelGap
        this.group.position.z = -(this.halo.settings.tube + gap + height / 2)
        this.layout(0)
    }

    //Helpers
    get trackRadius() {
        let panelShare = TAU / PROJECTS.length
        let gap = this.settings.panelGap
        return (PANEL_ASPECT * this.settings.height + gap * this.halo.settings.radius) / panelShare
    }

    //A flat strip bent onto the ring in the vertex shader, so its arc and crop can change every frame without new geometry
    createPanel(map, hoverMap, project) {
        let radius = this.trackRadius
        const { height, panelSegments } = this.settings
        const panel = { map, project, hoverMix: uniform(0), start: uniform(0), arc: uniform(0), uvScale: uniform(new Vector2(1, 1)), uvOffset: uniform(new Vector2()), weight: 1 }

        const material = new MeshBasicNodeMaterial({ side: DoubleSide })
        const angle = panel.start.add(uv().x.mul(panel.arc))
        material.positionNode = vec3(cos(angle).mul(radius), sin(angle).mul(radius), positionLocal.y.mul(height))
        let cardUv = uv().mul(panel.uvScale).add(panel.uvOffset)
        material.colorNode = hoverMap === map ? texture(map, cardUv) : mix(texture(map, cardUv), texture(hoverMap, cardUv), panel.hoverMix)

        panel.mesh = new Mesh(new PlaneGeometry(1, 1, panelSegments, 1), material)
        panel.mesh.frustumCulled = false //Its bounds are the flat strip's, not the bent one's
        this.group.add(panel.mesh)
        return panel
    }

    //Shares the circle by weight. The hovered panel eases wider, the rest narrower, and the focused panel's centre stays put
    layout(delta) {
        const { panelGap, expand, expandSmoothing } = this.settings
        let trackGap = panelGap * this.halo.settings.radius / this.trackRadius
        this.panels.forEach((panel, index) => panel.weight = delta ? damp(panel.weight, index == this.hovered ? expand : 1, expandSmoothing, delta) : 1)

        const total = this.panels.reduce((sum, panel) => sum + panel.weight, 0)
        const shares = this.panels.map(panel => panel.weight / total * TAU)
        const starts = shares.map((share, index) => shares.slice(0, index).reduce((sum, value) => sum + value, 0))

        //Eased too: snapping it when the hover moves to a neighbour is what made the band lurch
        const shift = (this.focus + 0.5) / this.panels.length * TAU - (starts[this.focus] + shares[this.focus] / 2)
        this.shift = delta ? damp(this.shift, shift, expandSmoothing, delta) : shift

        this.panels.forEach((panel, index) => {
            panel.start.value = starts[index] + this.shift + trackGap / 2
            panel.arc.value = Math.max(shares[index] - trackGap, 0.01)
            this.fit(panel)
        })
    }

    //Crops the image like object-fit: cover on the panel's current arc. Seen from inside the ring images can come out mirrored, flipX / flipY correct it
    fit(panel) {
        const { height, flipX, flipY } = this.settings
        const panelAspect = this.trackRadius * panel.arc.value / height
        const imageWidth = panel.map.image?.videoWidth || panel.map.image?.width || 0
        const imageHeight = panel.map.image?.videoHeight || panel.map.image?.height || 0
        const imageAspect = imageWidth && imageHeight ? imageWidth / imageHeight : panelAspect
        const visibleX = Math.max(0, Math.min(1, panelAspect / imageAspect) - (imageWidth > 2 ? 2 * TEXTURE_EDGE_INSET / imageWidth : 0))
        const visibleY = Math.max(0, Math.min(1, imageAspect / panelAspect) - (imageHeight > 2 ? 2 * TEXTURE_EDGE_INSET / imageHeight : 0))
        panel.uvScale.value.set(flipX ? -visibleX : visibleX, flipY ? -visibleY : visibleY)
        let cropAnchor = panel.project.cropAnchor ?? .5
        let verticalMargin = imageHeight > 2 ? TEXTURE_EDGE_INSET / imageHeight : 0
        let verticalSpace = 1 - 2 * verticalMargin - visibleY
        let verticalOffset = flipY
            ? 1 - verticalMargin - verticalSpace * cropAnchor
            : verticalMargin + verticalSpace * cropAnchor
        panel.uvOffset.value.set((1 + (flipX ? visibleX : -visibleX)) / 2, verticalOffset)
    }

    //Which panel the mouse is over: the pointer ray against the band's cylinder, in the band's own space
    pick() {
        const { pointer, camera } = this.stage
        if (!pointer.mouse) return -1
        let target = document.elementFromPoint((pointer.x + 1) * innerWidth / 2, (pointer.y + 1) * innerHeight / 2)
        if (!target || target.closest('.header, dialog, .scrollbar, a, button')) return -1

        this.raycaster.setFromCamera(this.pointer.set(pointer.x, -pointer.y), camera)
        const { origin, direction } = this.raycaster.ray.applyMatrix4(this.toLocal.copy(this.group.matrixWorld).invert())
        let radius = this.trackRadius
        const a = direction.x ** 2 + direction.y ** 2
        const b = 2 * (origin.x * direction.x + origin.y * direction.y)
        const root = Math.sqrt(b * b - 4 * a * (origin.x ** 2 + origin.y ** 2 - radius ** 2))

        for (const distance of [(-b - root) / (2 * a), (-b + root) / (2 * a)]) {
            if (!(distance > 0) || Math.abs(origin.z + direction.z * distance) > this.settings.height / 2) continue
            const angle = Math.atan2(origin.y + direction.y * distance, origin.x + direction.x * distance)
            return this.panels.findIndex(panel => panel.mesh.visible && ((angle - panel.start.value) % TAU + TAU) % TAU < panel.arc.value)
        }
        return -1
    }

    setHovered(index) {
        if (index === this.hovered) return
        this.hovered = index
        if (this.services) {
            this.services.style.display = index < 0 ? 'none' : 'block'
            this.servicesText.textContent = PROJECTS[index]?.services ?? ''
            this.servicesWidth = this.servicesText.getComputedTextLength()
            this.serviceGap = parseFloat(getComputedStyle(document.documentElement).fontSize)
        }
        if (index >= 0) this.focus = index
        document.documentElement.toggleAttribute('data-project-cursor', index >= 0 && !!this.cursor)
        this.updateCaption()
        this.cursorFrames[this.cursorIndex]?.forEach(image => { image.hidden = true })
        this.cursorIndex = index
        this.cursorFrame = 0
        this.cursorElapsed = 0
        if (index >= 0 && this.cursorFrames[index]) this.cursorFrames[index][0].hidden = false
        this.cursor?.toggleAttribute('data-difference', !!PROJECTS[index]?.difference)
    }

    async updateCaption() {
        let caption = this.caption
        if (!caption) return
        let version = ++this.captionVersion
        this.captionAnimations.forEach(animation => animation.cancel())
        this.captionAnimations = []
        let reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
        let lines = [...caption.querySelectorAll('.projects__caption-line > span')]
        if (lines.length && !reducedMotion) {
            this.captionAnimations = lines.map((line, index) => line.animate(
                [{ transform: getComputedStyle(line).transform }, { transform: 'translateY(140%)' }],
                { duration: CAPTION_EXIT_DURATION, delay: index * CAPTION_LINE_DELAY, easing: 'cubic-bezier(.4, 0, .8, 1)', fill: 'both' }
            ))
            await Promise.allSettled(this.captionAnimations.map(animation => animation.finished))
        }
        if (version !== this.captionVersion || caption !== this.caption) return
        caption.replaceChildren()
        let project = PROJECTS[this.hovered]
        caption.hidden = !project
        if (!project) return
        for (let [index, text] of project.caption.split('\n').entries()) {
            let mask = document.createElement('span')
            let line = document.createElement('span')
            mask.className = 'projects__caption-line'
            line.textContent = text
            mask.append(line)
            caption.append(mask)
            if (!reducedMotion) this.captionAnimations.push(line.animate(
                [{ transform: 'translateY(140%)' }, { transform: 'translateY(0)' }],
                { duration: CAPTION_ENTER_DURATION, delay: index * CAPTION_LINE_DELAY, easing: 'cubic-bezier(.22, 1, .36, 1)', fill: 'both' }
            ))
        }
    }

    updateCursor(delta) {
        if (this.hovered < 0 || !this.cursor) return
        let panel = this.panels[this.hovered]
        let radius = this.trackRadius
        let project = angle => this.captionPoint.set(radius * Math.cos(angle), radius * Math.sin(angle), -this.settings.height / 2)
            .applyMatrix4(this.group.matrixWorld).project(this.stage.camera)
        let path = ''
        let left, right
        for (let segment = 0; segment <= this.settings.panelSegments; segment++) {
            let edge = project(panel.start.value + panel.arc.value * segment / this.settings.panelSegments)
            right = (edge.x + 1) * innerWidth / 2
            left ??= right
            path += (segment ? 'L' : 'M') + right + ' ' + ((1 - edge.y) * innerHeight / 2 - this.serviceGap)
        }
        this.servicesPath.setAttribute('d', path)
        let width = Math.max(1, right - left)
        let mouse = (this.stage.pointer.x + 1) * innerWidth / 2
        let travel = Math.max(0, width - this.servicesWidth)
        this.servicesText.setAttribute('startOffset', travel * .25 * clamp((mouse - left) / width, 0, 1))
        let frames = this.cursorFrames[this.hovered]
        this.cursorElapsed += delta * 1000
        if (frames.length > 1 && this.cursorElapsed >= CURSOR_INTERVAL) {
            frames[this.cursorFrame].hidden = true
            this.cursorFrame = (this.cursorFrame + 1) % frames.length
            frames[this.cursorFrame].hidden = false
            this.cursorElapsed %= CURSOR_INTERVAL
        }
        let { pointer } = this.stage
        this.cursor.style.transform = `translate(${(pointer.x + 1) * innerWidth / 2}px, ${(pointer.y + 1) * innerHeight / 2}px)`
    }

    updateVideos(playing) {
        if (this.videosPlaying !== playing) {
            this.videosPlaying = playing
            for (let { video } of this.videos) {
                if (playing) video.play().catch(() => {})
                else video.pause()
            }
        }
        if (!playing) return
        for (let media of this.videos) this.updateVideoFrame(media)
    }

    updateVideoFrame(media) {
        let { video, canvas, context, map } = media
        if (!context || video.readyState < 2 || !video.videoWidth || media.lastTime === video.currentTime) return
        let width = Math.min(VIDEO_MAX_WIDTH, video.videoWidth)
        let height = Math.max(1, Math.round(width * video.videoHeight / video.videoWidth))
        if (canvas.width !== width || canvas.height !== height) {
            map.dispose()
            canvas.width = width
            canvas.height = height
        }
        context.drawImage(video, 0, 0, width, height)
        map.needsUpdate = true
        map.userData.ready = true
        media.lastTime = video.currentTime
    }

    clear() {
        this.group.children.forEach(panel => { panel.geometry.dispose(); panel.material.dispose() })
        this.group.clear()
    }

    //Animation
    update(delta) {
        const { fadeIn, fadeOut, materialOut, materialIn, introStart } = this.settings
        const scroll = this.getScroll()
        const concealed = easeReveal(clamp(inverseLerp(materialOut.start, materialOut.end, scroll), 0, 1))
        const restored = easeReveal(clamp(inverseLerp(materialIn.start, materialIn.end, scroll), 0, 1))
        this.halo.sliderSweep.value = 1 - concealed + restored
        let enter = smootherstep(scroll, fadeIn.start, fadeIn.end)

        let exit = smootherstep(scroll, fadeOut.start, fadeOut.end)
        let orbit = clamp(inverseLerp(fadeIn.end, fadeOut.start, scroll), 0, 1)
        this.visibility = scroll > fadeIn.start && scroll < fadeOut.end ? 1 : 0
        this.group.visible = !!this.visibility
        if (this.intro) {
            let headingVisible = scroll >= introStart && scroll < fadeOut.end
            if (headingVisible !== this.introVisible) {
                this.introVisible = headingVisible
                this.intro.hidden = !headingVisible
                this.introLeaving = false
                this.introReveal.stop()
                this.introReveal.setup()
                if (headingVisible && scroll < fadeIn.start - .2) this.introReveal.playIn()
                else if (headingVisible) this.introLeaving = true
                this.headingExitTime = 0
            }
            let headingLeaving = scroll >= fadeIn.start - .2
            if (headingVisible && headingLeaving !== this.introLeaving) {
                this.introLeaving = headingLeaving
                this.headingExitTime = 0
                let { rise, blur, duration, stagger, outDuration, outStagger } = settings.reveal
                this.introReveal.play(
                    { transform: `translateY(${headingLeaving ? rise : 0}%)` },
                    { filter: `blur(${headingLeaving ? blur : 0}px)` },
                    { duration: headingLeaving ? outDuration : duration, gap: headingLeaving ? outStagger : stagger }
                )

            }
            let moveStart = introStart + (fadeIn.start - introStart) * INTRO_REVEAL_PORTION
            let progress = clamp(inverseLerp(moveStart, fadeIn.start - .65, scroll), 0, 1)
            if (headingVisible && (this.introViewportHeight !== this.stage.height || this.introViewportWidth !== window.innerWidth)) {
                this.introViewportHeight = this.stage.height
                this.introViewportWidth = window.innerWidth
                let bottom = parseFloat(getComputedStyle(document.documentElement).fontSize) * INTRO_BOTTOM_REM
                this.introTravel = Math.max(0, this.stage.height / 2 - bottom - this.intro.offsetHeight / 2)
            }
            this.intro.style.setProperty('--projects-title-lift', `${-progress * (this.introTravel ?? 0)}px`)
        }
        if (this.introLeaving) this.headingExitTime += delta
        let leaveDuration = settings.reveal.outDuration + settings.reveal.outStagger * ((this.introReveal?.lines.length ?? 1) - 1)
        let lettering = smootherstep(this.headingExitTime ?? 0, leaveDuration, leaveDuration + .25)
        this.halo.relief.lettering.value = enter * lettering * (1 - restored)
        this.updateVideos(this.group.visible)
        if (!this.group.visible) {
            this.setHovered(-1)
            return
        }

        this.group.rotation.z = OPENING_ANGLE + (1 - enter) * ENTRY_ROTATION - orbit * TAU - exit * EXIT_ROTATION
        this.layout(delta)
        this.group.updateWorldMatrix(true, false)
        this.panels.forEach((panel, index) => {
            let angle = this.group.rotation.z + (index + .5) / this.panels.length * TAU
            panel.mesh.visible = angle < Math.PI / 2 && angle > -Math.PI * 1.5
            panel.hoverMix.value = damp(panel.hoverMix.value, index === this.hovered ? 1 : 0, this.settings.expandSmoothing, delta)
        })
        this.stage.camera.updateMatrixWorld()
        let apex = this.captionPoint.set(0, -this.trackRadius, this.group.position.z - this.settings.height / 2)
            .applyMatrix4(this.halo.mesh.matrixWorld).project(this.stage.camera)
        this.caption.style.top = Math.max(0, (1 - apex.y) * innerHeight / 4) + 'px'
        this.setHovered(this.pick())
        this.updateCursor(delta)
    }

    hide() {
        this.visibility = 0
        this.group.visible = false
        this.halo.sliderSweep.value = 1
        this.halo.relief.lettering.value = 0
        this.setHovered(-1)
        this.updateVideos(false)
        if (this.intro) this.intro.hidden = true
    }

    destroy() {
        this.destroyed = true
        this.hide()
        this.unmount()
        this.clear()
        this.videos.forEach(({ video }) => { video.pause(); video.removeAttribute('src'); video.load() })
        this.textures.forEach(map => map.dispose())
        this.group.removeFromParent()
    }
}
