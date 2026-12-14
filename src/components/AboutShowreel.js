import { cubicBezier } from 'motion'

const DESKTOP_GROWTH = 47.6
const MOBILE_GROWTH = 32.2
const DESKTOP_GROW_EASE = cubicBezier(.25, .384, .65, .918)
const MOBILE_GROW_EASE = cubicBezier(.2, .596, .05, .627)
const OPEN_DURATION = 1100
const CLOSE_DURATION = 900
const MORPH_EASING = 'cubic-bezier(.76, 0, .24, 1)'
const FULL_CLIP = 'inset(0px round 0px)'
const FALLBACK_VIDEO_RATIO = 16 / 9
const BELOW_FOLD_BASE_HEIGHT = 0.425

export default class AboutShowreel {
    constructor(element, { stage, scroll }) {
        this.element = element
        this.stage = stage
        this.scroll = scroll
        this.trigger = element.querySelector('.about-reel__trigger')
        this.video = this.trigger.querySelector('video')
        this.dialog = element.querySelector('.about-player')
        this.screen = this.dialog.querySelector('.about-player__screen')
        this.closeButton = this.dialog.querySelector('.about-player__close')
        this.events = new AbortController()
        this.animations = []
        this.mobile = matchMedia('(max-width: 768px)')
        this.reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
        this.observer = new IntersectionObserver(([entry]) => {
            this.inView = entry.isIntersecting
            this.updatePreview()
        })
    }

    setup() {
        let { signal } = this.events
        this.trigger.addEventListener('click', this.open, { signal })
        this.screen.addEventListener('click', this.close, { signal })
        this.closeButton.addEventListener('click', this.close, { signal })
        this.dialog.addEventListener('cancel', event => {
            event.preventDefault()
            this.close()
        }, { signal })
        for (let surface of [this.trigger, this.dialog]) {
            surface.addEventListener('pointermove', this.moveCursor, { signal })
            surface.addEventListener('pointerleave', this.hideCursor, { signal })
        }
        this.reducedMotion.addEventListener('change', this.resize, { signal })
        this.observer.observe(this.element)
        this.stage.add(this)
        this.resize()
        document.fonts.ready.then(() => { if (!signal.aborted) this.resize() })
    }

    moveCursor = event => {
        let surface = event.currentTarget
        if (event.pointerType !== 'mouse' || this.closeButton.contains(event.target)) {
            this.hideCursor(event)
            return
        }
        surface.style.setProperty('--reel-pointer-x', `${event.clientX}px`)
        surface.style.setProperty('--reel-pointer-y', `${event.clientY}px`)
        surface.setAttribute('data-reel-pointer', '')
    }

    hideCursor = event => event.currentTarget.removeAttribute('data-reel-pointer')

    updatePreview() {
        if (this.dialog.open) return
        if (this.inView && !this.reducedMotion.matches) this.video.play().catch(() => {})
        else this.video.pause()
    }

    resize = () => {
        let rootSize = parseFloat(getComputedStyle(document.documentElement).fontSize)
        this.reelTop = this.element.getBoundingClientRect().top + this.scroll.actualScroll
        this.scrollStart = Math.max(0, this.reelTop - this.stage.height)
        this.baseHeight = this.scrollStart ? this.stage.height * BELOW_FOLD_BASE_HEIGHT : Math.max(1, this.stage.height - this.reelTop)
        let growth = this.mobile.matches ? MOBILE_GROWTH : DESKTOP_GROWTH
        this.fullHeight = this.baseHeight + (this.reducedMotion.matches ? 0 : growth * rootSize)
        this.element.style.setProperty('--reel-height', `${this.fullHeight}px`)
        this.previousScroll = undefined
        this.update()
        this.updatePreview()
    }

    update() {
        if (this.previousScroll === this.scroll.scroll || this.dialog.open) return
        this.previousScroll = this.scroll.scroll
        let progress = Math.max(0, Math.min(1, (this.scroll.scroll - this.scrollStart) / (this.reelTop + this.fullHeight - this.scrollStart)))
        let ease = this.mobile.matches ? MOBILE_GROW_EASE : DESKTOP_GROW_EASE
        this.crop = (this.fullHeight - this.baseHeight) * (1 - ease(progress)) / this.fullHeight
        this.trigger.style.setProperty('--reel-crop', `${this.crop * 100}%`)
        this.trigger.style.setProperty('--reel-radius', `${(1 - this.crop) * 50}%`)
    }

    videoFrame(centerX, centerY, width, height) {
        let ratio = this.video.videoWidth / this.video.videoHeight || FALLBACK_VIDEO_RATIO
        let videoWidth = Math.max(width, height * ratio)
        let videoHeight = videoWidth / ratio
        return {
            width: `${videoWidth}px`,
            height: `${videoHeight}px`,
            transform: `translate(${centerX - videoWidth / 2}px, ${centerY - videoHeight / 2}px)`
        }
    }

    frames() {
        let oval = this.trigger.getBoundingClientRect()
        let viewport = this.screen.getBoundingClientRect()
        let left = oval.left - viewport.left
        let top = oval.top - viewport.top
        let height = oval.height * (1 - this.crop)
        return {
            oval: {
                clip: `inset(${top}px ${viewport.right - oval.right}px ${viewport.bottom - oval.top - height}px ${left}px round ${oval.width / 2}px / ${height / 2}px)`,
                video: this.videoFrame(left + oval.width / 2, top + height / 2, oval.width, oval.height)
            },
            full: {
                clip: FULL_CLIP,
                video: this.videoFrame(viewport.width / 2, viewport.height / 2, viewport.width, viewport.height)
            }
        }
    }

    animate(from, to, duration) {
        this.cancelAnimations()
        let settings = { duration: this.reducedMotion.matches ? 0 : duration, easing: MORPH_EASING, fill: 'both' }
        this.animations = [
            this.screen.animate({ clipPath: [from.clip, to.clip] }, settings),
            this.video.animate([from.video, to.video], settings)
        ]
        return Promise.all(this.animations.map(animation => animation.finished))
    }

    cancelAnimations() {
        for (let animation of this.animations) animation.cancel()
        this.animations = []
    }

    open = () => {
        if (this.dialog.open || this.scroll.isStopped) return
        this.update()
        this.scroll.stop()
        this.dialog.showModal()
        this.screen.append(this.video)
        this.trigger.removeAttribute('data-reel-pointer')
        this.video.removeAttribute('aria-hidden')
        this.video.muted = false
        this.video.currentTime = 0
        this.video.play().catch(() => {
            if (!this.dialog.open) return
            this.video.muted = true
            this.video.play().catch(() => {})
        })
        let { oval, full } = this.frames()
        this.animate(oval, full, OPEN_DURATION).then(() => this.cancelAnimations(), () => {})
    }

    close = () => {
        if (!this.dialog.open || this.closing) return
        this.closing = true
        let { width, height, transform } = getComputedStyle(this.video)
        let clip = getComputedStyle(this.screen).clipPath
        let current = { clip: clip === 'none' ? FULL_CLIP : clip, video: { width, height, transform } }
        this.animate(current, this.frames().oval, CLOSE_DURATION).then(() => this.finish(), () => {})
    }

    finish(restoreScroll = true) {
        this.cancelAnimations()
        this.closing = false
        if (!this.dialog.open) return
        this.dialog.removeAttribute('data-reel-pointer')
        this.video.muted = true
        this.video.setAttribute('aria-hidden', 'true')
        this.trigger.prepend(this.video)
        this.dialog.close()
        if (restoreScroll) {
            this.scroll.start()
            this.resize()
            this.trigger.focus({ preventScroll: true })
        }
    }

    destroy() {
        this.events.abort()
        this.observer.disconnect()
        this.stage.remove(this)
        this.finish(false)
        this.video.pause()
    }
}
