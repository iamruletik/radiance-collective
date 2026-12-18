import { REVEAL_EASE } from '../core/revealEase.js'

const EXPAND_DURATION = 650
const COLLAPSE_DURATION = 450
const PANEL_EASING = `cubic-bezier(${REVEAL_EASE.join(',')})`

export default class HeroMedia {
    constructor(trigger, { scroll }) {
        this.trigger = trigger
        this.reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
        this.video = trigger.querySelector('video')
        this.scroll = scroll
        this.events = new AbortController()
        this.dialog = trigger.closest('.home').querySelector('.hero-media-dialog')
        this.panel = this.dialog.querySelector('.hero-media-dialog__panel')
        this.backdrop = this.dialog.querySelector('.hero-media-dialog__backdrop')
        this.closeButton = this.dialog.querySelector('.hero-media-dialog__close')
        this.animations = []
    }

    setup() {
        let { signal } = this.events
        this.reducedMotion.addEventListener('change', this.syncPreview, { signal })
        this.syncPreview()
        this.trigger.closest('.hero__explore').addEventListener('click', this.open, { signal })
        this.backdrop.addEventListener('click', this.close, { signal })
        this.panel.addEventListener('click', this.close, { signal })
        this.closeButton.addEventListener('click', this.close, { signal })
        this.dialog.addEventListener('pointermove', this.moveCursor, { signal })
        this.dialog.addEventListener('pointerleave', this.hideCursor, { signal })
        this.dialog.addEventListener('cancel', event => {
            event.preventDefault()
            this.close()
        }, { signal })
    }

    syncPreview = () => {
        if (this.dialog.open) return
        if (this.reducedMotion.matches) this.video.pause()
        else this.video.play().catch(() => {})
    }

    moveCursor = event => {
        if (event.pointerType !== 'mouse') return this.hideCursor()
        this.dialog.style.setProperty('--hero-pointer-x', `${event.clientX}px`)
        this.dialog.style.setProperty('--hero-pointer-y', `${event.clientY}px`)
        this.dialog.setAttribute('data-hero-pointer', '')
    }

    hideCursor = () => this.dialog.removeAttribute('data-hero-pointer')

    tileFrame() {
        let tile = this.trigger.getBoundingClientRect()
        let panel = this.panel.getBoundingClientRect()
        let scaleX = tile.width / panel.width
        let scaleY = tile.height / panel.height
        let radius = parseFloat(getComputedStyle(this.trigger).borderTopLeftRadius)
        return {
            transform: `translate(${tile.left - panel.left}px, ${tile.top - panel.top}px) scale(${scaleX}, ${scaleY})`,
            borderRadius: `${radius / scaleX}px / ${radius / scaleY}px`
        }
    }

    animate(panelFrames, backdropOpacity, duration) {
        let options = { duration, easing: PANEL_EASING, fill: 'both' }
        this.animations = [
            this.panel.animate(panelFrames, options),
            this.backdrop.animate({ opacity: backdropOpacity }, options)
        ]
    }

    open = () => {
        if (this.dialog.open || this.scroll.isStopped) return
        this.scroll.stop()
        this.dialog.showModal()
        this.panel.append(this.video)
        this.video.muted = false
        this.video.play().catch(() => {
            this.video.muted = true
            this.video.play().catch(() => {})
        })
        this.trigger.classList.add('is-expanded')
        if (this.reducedMotion.matches) return
        let expanded = { transform: 'none', borderRadius: getComputedStyle(this.panel).borderRadius }
        this.animate([this.tileFrame(), expanded], [0, 1], EXPAND_DURATION)
    }

    close = () => {
        if (!this.dialog.open || this.closing) return
        if (this.reducedMotion.matches) {
            this.finish()
            return
        }
        this.closing = true
        let style = getComputedStyle(this.panel)
        let current = { transform: style.transform, borderRadius: style.borderRadius }
        let backdropOpacity = getComputedStyle(this.backdrop).opacity
        this.cancelAnimations()
        this.animate([current, this.tileFrame()], [backdropOpacity, 0], COLLAPSE_DURATION)
        this.animations[0].finished.then(() => this.finish(), () => {})
    }

    cancelAnimations() {
        this.animations.forEach(animation => animation.cancel())
        this.animations = []
    }

    finish(restoreScroll = true) {
        this.cancelAnimations()
        this.closing = false
        this.hideCursor()
        if (!this.dialog.open) return
        this.trigger.classList.remove('is-expanded')
        this.video.muted = true
        this.trigger.append(this.video)
        this.dialog.close()
        this.syncPreview()
        if (restoreScroll) {
            this.scroll.start()
            this.trigger.focus({ preventScroll: true })
        }
    }

    destroy() {
        this.events.abort()
        this.finish(false)
    }
}
