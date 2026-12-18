import hoverSoundUrl from '/assets/sounds/hover2.wav'

const HOVER_TARGET = 'a[href]:not([aria-disabled="true"]), button:enabled:not([aria-disabled="true"])'
const MENU_TARGET = 'button.header__menu:enabled:not([aria-disabled="true"])'
const MENU_NOTES = ['A3', 'C4', 'D4', 'E4', 'G4']
const CHORD_CHANCE = .25
// Diatonic thirds and fifths above A, C, D, E and G in A natural minor.
const TRIADS = [[0,3,7], [0,4,7], [0,3,7], [0,3,7], [0,4,7]]
const NOTE_GAIN = .42

export default class InterfaceSounds {
    constructor() {
        this.events = new AbortController()
        this.AudioContext = globalThis.AudioContext ?? globalThis.webkitAudioContext
        if (this.AudioContext) {
            let pack = new URLSearchParams(location.search).get('piano')
            let directory = ['grand', 'vibes', 'kalimba', 'musicbox', 'koto', 'crystal'].includes(pack) ? '/piano/' + pack + '/' : '/piano/'
            this.notes = MENU_NOTES.map(note => fetch(directory + note + '.mp3', { signal: this.events.signal })
                .then(response => response.ok ? response.arrayBuffer() : null)
                .catch(() => null))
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
            this.buffers ??= this.notes.map(note => note
                .then(file => file && this.context.decodeAudioData(file))
                .catch(() => null))
            this.hoverLoad ??= this.hoverFile
                .then(file => file && !this.events.signal.aborted ? this.context.decodeAudioData(file) : null)
                .then(buffer => { this.hoverBuffer = buffer })
                .catch(() => {})
        } catch {}
    }

    onHover = ({ target, relatedTarget, pointerType }) => {
        if (pointerType === 'touch' || this.context?.state !== 'running' || !this.hoverBuffer) return
        let control = target?.closest?.(HOVER_TARGET)
        if (!control || control.matches(MENU_TARGET) || control === relatedTarget?.closest?.(HOVER_TARGET)) return

        let source = this.context.createBufferSource()
        source.buffer = this.hoverBuffer
        source.connect(this.context.destination)
        source.start()
    }

    onClick = ({ target }) => {
        this.unlockHover()
        if (!target?.closest?.(MENU_TARGET)) return

        this.playMenuNote()
    }

    playMenuNote() {
        this.playNote(Math.random() < CHORD_CHANCE)
    }

    async playNote(chord = false) {
        this.unlockHover()
        if (!this.buffers) return
        let note = Math.floor(Math.random() * this.buffers.length)
        let buffer = await this.buffers[note]
        if (!buffer || this.events.signal.aborted) return
        let intervals = chord ? TRIADS[note] : [0]
        let start = this.context.currentTime
        for (let semitones of intervals) {
            let source = this.context.createBufferSource()
            let volume = this.context.createGain()
            source.buffer = buffer
            source.playbackRate.value = 2 ** (semitones / 12)
            volume.gain.value = NOTE_GAIN / Math.sqrt(intervals.length)
            source.connect(volume).connect(this.context.destination)
            source.start(start)
        }
    }

    destroy() {
        this.events.abort()
        this.context?.close().catch(() => {})
    }
}
