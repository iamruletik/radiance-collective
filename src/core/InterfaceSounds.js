import hoverSoundUrl from '/assets/sounds/hover2.wav'
import menuSoundUrl from '/assets/sounds/menu.mp3'

const HOVER_TARGET = 'a[href]:not([aria-disabled="true"]), button:enabled:not([aria-disabled="true"])'
const MENU_TARGET = 'button.header__menu:enabled:not([aria-disabled="true"])'
const MENU_FADE_DURATION = 0.25

export default class InterfaceSounds {
    constructor() {
        this.events = new AbortController()
        this.menuSound = new Audio(menuSoundUrl)
        this.AudioContext = globalThis.AudioContext ?? globalThis.webkitAudioContext
        if (this.AudioContext) {
            this.hoverFile = fetch(hoverSoundUrl, { signal: this.events.signal })
                .then(response => response.ok ? response.arrayBuffer() : null)
                .catch(() => null)
        }
    }

    setup() {
        let { signal } = this.events
        document.addEventListener('pointerover', this.onHover, { signal, passive: true })
        document.addEventListener('click', this.onClick, { signal, capture: true })
        document.addEventListener('keydown', this.unlockHover, { signal, capture: true })
    }

    unlockHover = () => {
        if (!this.AudioContext) return
        try {
            this.context ??= new this.AudioContext()
            if (this.context.state !== 'running') this.context.resume().catch(() => {})
            this.hoverLoad ??= this.hoverFile
                .then(file => file && !this.events.signal.aborted ? this.context.decodeAudioData(file) : null)
                .then(buffer => { this.hoverBuffer = buffer })
                .catch(() => {})
        } catch {}
    }

    onHover = ({ target, relatedTarget, pointerType }) => {
        if (pointerType === 'touch' || this.context?.state !== 'running' || !this.hoverBuffer) return
        let control = target?.closest?.(HOVER_TARGET)
        if (!control || control === relatedTarget?.closest?.(HOVER_TARGET)) return

        let source = this.context.createBufferSource()
        source.buffer = this.hoverBuffer
        source.connect(this.context.destination)
        source.start()
    }

    onClick = ({ target }) => {
        this.unlockHover()
        if (!target?.closest?.(MENU_TARGET)) return

        this.menuSound.currentTime = 0
        this.scheduleMenuFade()
        this.menuSound.play().then(this.scheduleMenuFade).catch(() => {})
    }

    scheduleMenuFade = () => {
        let context = this.context
        let remaining = this.menuSound.duration - this.menuSound.currentTime
        if (context?.state !== 'running' || !Number.isFinite(remaining) || remaining <= 0) return

        if (!this.menuGain) {
            this.menuGain = context.createGain()
            context.createMediaElementSource(this.menuSound).connect(this.menuGain)
            this.menuGain.connect(context.destination)
        }
        let { gain } = this.menuGain
        let now = context.currentTime
        let end = now + remaining
        gain.cancelScheduledValues(now)
        gain.setValueAtTime(1, now)
        gain.setValueAtTime(1, Math.max(now, end - MENU_FADE_DURATION))
        gain.linearRampToValueAtTime(0, end)
    }

    destroy() {
        this.events.abort()
        this.menuSound.pause()
        this.context?.close().catch(() => {})
    }
}
