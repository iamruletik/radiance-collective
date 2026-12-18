let images = Object.values(import.meta.glob('/assets/images/infinite/*.{png,jpg,jpeg,webp}', {
    eager: true, query: '?url', import: 'default'
}))
const PAN_RESPONSE = 12
const DRAG_RESPONSE = 19
const SETTLED = .0001
const DRAG_THRESHOLD = 5
const COLUMNS = 4
const ROWS = 3
const JITTER = .65
const MIN_SCALE = .65
const MAX_SCALE = 1.3
let wrap = (value, size) => ((value % size) + size) % size

export default class VisualExperiments {
    constructor(element) {
        this.element = element
        this.viewer = element.parentElement.querySelector('dialog')
        this.events = new AbortController()
        this.title = element.parentElement.querySelector('h1')
        this.reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
        this.offset = { x: 0, y: 0, currentX: 0, currentY: 0 }
        this.tiles = []
        this.layer = 0
    }

    setup() {
        let { signal } = this.events
        if (!images.length) return
        let choices = []
        for (let row = 0; row < ROWS; row++) {
            for (let column = 0; column < COLUMNS; column++) {
                if (!choices.length) choices = [...images]
                let button = document.createElement('button')
                let image = new Image()
                image.draggable = false
                let scale = MIN_SCALE + Math.random() * (MAX_SCALE - MIN_SCALE)
                image.style.setProperty('--image-scale', scale)
                image.alt = 'View experiment ' + (this.tiles.length + 1)
                image.src = choices.splice(Math.floor(Math.random() * choices.length), 1)[0]
                button.append(image)
                this.element.append(button)
                let tile = {
                    button,
                    x: column + .5 + (Math.random() - .5) * JITTER,
                    y: row + .5 + (Math.random() - .5) * JITTER
                }
                this.tiles.push(tile)
                button.addEventListener('focus', () => {
                    if (!button.matches(':focus-visible')) return
                    button.style.zIndex = ++this.layer
                    this.offset.x = this.offset.currentX = this.element.clientWidth / (2 * this.width) - tile.x
                    this.offset.y = this.offset.currentY = this.element.clientHeight / (2 * this.height) - tile.y
                    this.draw()
                }, { signal })
                button.addEventListener('click', event => {
                    if (event.detail && this.dragged) return
                    this.viewer.querySelector('img').src = image.src
                    this.viewer.showModal()
                    if (!this.reducedMotion.matches) this.viewer.animate({
                        opacity: [0, 1], transform: ['scale(.85)', 'scale(1)']
                    }, { duration: 500, easing: 'cubic-bezier(.22,1,.36,1)' })
                }, { signal })
            }
        }
        this.viewer.querySelector('button').setAttribute('aria-label', 'Close image')
        this.viewer.addEventListener('click', () => this.viewer.close(), { signal })
        this.element.addEventListener('pointerdown', this.start, { signal })
        this.element.addEventListener('pointermove', this.move, { signal })
        this.element.addEventListener('lostpointercapture', () => { this.drag = null }, { signal })
        this.element.addEventListener('wheel', event => {
            if (event.ctrlKey) return
            event.preventDefault()
            this.offset.x -= event.deltaX / this.width
            this.offset.y -= event.deltaY / this.height
            this.schedule()
        }, { signal, passive: false })
        addEventListener('resize', this.resize, { signal })
        this.resize()
    }

    resize = () => {
        this.width = Math.max(180, this.element.clientWidth / 3)
        this.height = Math.max(180, this.element.clientHeight / 2)
        this.draw()
    }

    start = event => {
        if (!event.isPrimary || event.button !== 0) return
        let tile = this.tiles.find(item => item.button.contains(event.target))
        let target = tile ?? this.offset
        if (tile) tile.button.style.zIndex = ++this.layer
        this.dragged = false
        this.drag = { target, x: target.x, y: target.y, start: event }
        ;(tile?.button ?? this.element).setPointerCapture(event.pointerId)
    }

    move = event => {
        if (event.pointerId !== this.drag?.start.pointerId) return
        let { target, start, x, y } = this.drag
        let horizontal = event.clientX - start.clientX
        let vertical = event.clientY - start.clientY
        if (!this.dragged && Math.hypot(horizontal, vertical) < DRAG_THRESHOLD) return
        this.dragged = true
        target.x = x + horizontal / this.width
        target.y = y + vertical / this.height
        this.schedule()
    }

    schedule() {
        if (this.frame) return
        this.previous = performance.now()
        this.frame = requestAnimationFrame(this.tick)
    }

    tick = now => {
        let delta = (now - this.previous) / 1000
        this.previous = now
        let moving = false
        for (let item of [this.offset, ...this.tiles]) {
            let response = item === this.offset ? PAN_RESPONSE : DRAG_RESPONSE
            let blend = this.reducedMotion.matches ? 1 : 1 - Math.exp(-response * delta)
            item.currentX += (item.x - item.currentX) * blend
            item.currentY += (item.y - item.currentY) * blend
            if (Math.abs(item.x - item.currentX) + Math.abs(item.y - item.currentY) > SETTLED) moving = true
            else {
                item.currentX = item.x
                item.currentY = item.y
            }
        }
        this.draw()
        this.frame = moving ? requestAnimationFrame(this.tick) : null
    }

    draw() {
        let { currentX, currentY } = this.offset
        this.title.style.transform = 'translate3d(' + currentX * this.width + 'px,' + currentY * this.height + 'px,0) translate(-50%, -50%)'
        for (let tile of this.tiles) {
            tile.currentX ??= tile.x
            tile.currentY ??= tile.y
            let x = (wrap(tile.currentX + currentX + .5, COLUMNS) - .5) * this.width
            let y = (wrap(tile.currentY + currentY + .5, ROWS) - .5) * this.height
            tile.button.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0) translate(-50%, -50%)'
        }
    }

    destroy() {
        cancelAnimationFrame(this.frame)
        this.events.abort()
        this.viewer.close()
        this.element.replaceChildren()
    }
}
