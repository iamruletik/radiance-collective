const SCROLL_KEYS = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', ' '])
const KEY_SCROLL_STEP = 40
const KEY_PAGE_FRACTION = 0.9

export default class HomeScrollLoop {
    constructor(lenis) {
        this.lenis = lenis
        this.originalSyncTouch = lenis.options.syncTouch
    }

    setup(content) {
        let hero = content.querySelector('.hero')
        if (!hero) return
        let copy = hero.cloneNode(true)
        copy.removeAttribute('data-component')
        copy.querySelectorAll('[data-component], [data-reveal], [data-halo-anchor]').forEach(element => {
            element.removeAttribute('data-component')
            element.removeAttribute('data-reveal')
            element.removeAttribute('data-halo-anchor')
        })
        this.preview = document.createElement('div')
        this.preview.className = 'home-loop-preview'
        this.preview.inert = true
        this.preview.setAttribute('aria-hidden', 'true')
        this.preview.append(copy)
        content.append(this.preview)
        this.lenis.options.infinite = true
        this.lenis.options.syncTouch = true
        this.resize()
        window.addEventListener('keydown', this.scrollPastEdge)
    }

    resize() {
        if (!this.preview || this.viewportHeight === window.innerHeight) return
        this.viewportHeight = window.innerHeight
        this.preview.style.height = `${this.viewportHeight}px`
        this.lenis.resize()
    }

    range(stageHeight) {
        if (!this.preview || !stageHeight || !(this.lenis.limit > this.viewportHeight)) return
        return { start: (this.lenis.limit - this.viewportHeight) / stageHeight, end: this.lenis.limit / stageHeight }
    }

    update() {
        if (!this.preview || this.lenis.isStopped || this.lenis.isScrolling !== 'native' || this.lenis.actualScroll < this.lenis.limit) return
        window.scrollTo({ top: 0, behavior: 'instant' })
        this.lenis.resize()
    }

    scrollPastEdge = event => {
        if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || !SCROLL_KEYS.has(event.key)) return
        if (event.target?.closest?.('a, button, input, select, textarea, [contenteditable]') || this.lenis.isStopped || this.lenis.isLocked) return
        let backward = event.key === 'ArrowUp' || event.key === 'PageUp' || (event.key === ' ' && event.shiftKey)
        if (backward ? this.lenis.actualScroll > 0 : this.lenis.actualScroll < this.lenis.limit) return
        event.preventDefault()
        let distance = event.key.startsWith('Arrow') ? KEY_SCROLL_STEP : this.viewportHeight * KEY_PAGE_FRACTION
        this.lenis.scrollTo(this.lenis.targetScroll + (backward ? -distance : distance), { programmatic: false, lerp: this.lenis.options.lerp })
    }

    destroy() {
        if (!this.preview) return
        window.removeEventListener('keydown', this.scrollPastEdge)
        this.preview.remove()
        this.preview = null
        this.viewportHeight = null
        this.lenis.options.infinite = false
        this.lenis.options.syncTouch = this.originalSyncTouch
        this.lenis.resize()
    }
}
