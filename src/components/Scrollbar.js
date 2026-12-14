const MIN_THUMB_REM = 2.4
const KEY_STEP = 40

export default class Scrollbar {
    constructor(scroll) {
        this.scroll = scroll
        this.track = document.createElement('div')
        this.track.className = 'scrollbar'
        this.track.setAttribute('role', 'scrollbar')
        this.track.setAttribute('aria-label', 'Page scroll')
        this.track.setAttribute('aria-orientation', 'vertical')
        this.track.setAttribute('aria-valuemin', '0')
        this.track.tabIndex = 0
        this.thumb = document.createElement('div')
        this.thumb.className = 'scrollbar__thumb'
        this.track.append(this.thumb)
    }

    setup() {
        document.body.append(this.track)
        this.track.addEventListener('pointerdown', this.startDrag)
        this.track.addEventListener('pointermove', this.drag)
        this.track.addEventListener('pointerup', this.endDrag)
        this.track.addEventListener('pointercancel', this.endDrag)
        this.track.addEventListener('keydown', this.keydown)
        addEventListener('resize', this.resize)
        this.resize()
    }

    resize = () => {
        this.minimumHeight = parseFloat(getComputedStyle(document.documentElement).fontSize) * MIN_THUMB_REM
    }

    update() {
        let height = this.track.clientHeight
        let limit = this.scroll.limit
        let viewport = document.documentElement.clientHeight
        let thumbHeight = limit > 0 ? Math.min(height, Math.max(this.minimumHeight, height * viewport / (viewport + limit))) : height
        let travel = height - thumbHeight
        let position = limit > 0 ? Math.max(0, Math.min(1, this.scroll.actualScroll / limit)) : 0
        this.travel = travel
        this.thumbHeight = thumbHeight
        this.track.hidden = limit <= 0
        this.thumb.style.height = `${thumbHeight}px`
        this.thumb.style.transform = `translateY(${position * travel}px)`
        this.track.setAttribute('aria-valuemax', String(Math.round(limit)))
        this.track.setAttribute('aria-valuenow', String(Math.round(position * limit)))
    }

    startDrag = event => {
        if (event.button !== 0 || this.scroll.isStopped || this.scroll.isLocked) return
        event.preventDefault()
        let thumb = this.thumb.getBoundingClientRect()
        this.dragOffset = event.clientY >= thumb.top && event.clientY <= thumb.bottom
            ? event.clientY - thumb.top : this.thumbHeight / 2
        this.track.setPointerCapture(event.pointerId)
        this.moveTo(event.clientY)
    }

    drag = event => {
        if (this.track.hasPointerCapture(event.pointerId)) this.moveTo(event.clientY)
    }

    endDrag = event => {
        if (this.track.hasPointerCapture(event.pointerId)) this.track.releasePointerCapture(event.pointerId)
    }

    moveTo(clientY) {
        if (!this.travel) return
        let top = this.track.getBoundingClientRect().top
        let progress = Math.max(0, Math.min(1, (clientY - top - this.dragOffset) / this.travel))
        this.scroll.scrollTo(progress * this.scroll.limit, { immediate: true })
    }

    keydown = event => {
        if (this.scroll.isStopped || this.scroll.isLocked) return
        let target = this.scroll.actualScroll
        if (event.key === 'ArrowDown') target += KEY_STEP
        else if (event.key === 'ArrowUp') target -= KEY_STEP
        else if (event.key === 'PageDown') target += window.innerHeight
        else if (event.key === 'PageUp') target -= window.innerHeight
        else if (event.key === 'Home') target = 0
        else if (event.key === 'End') target = this.scroll.limit
        else return
        event.preventDefault()
        event.stopPropagation()
        this.scroll.scrollTo(target, { immediate: true })
    }

    destroy() {
        this.track.removeEventListener('pointerdown', this.startDrag)
        this.track.removeEventListener('pointermove', this.drag)
        this.track.removeEventListener('pointerup', this.endDrag)
        this.track.removeEventListener('pointercancel', this.endDrag)
        this.track.removeEventListener('keydown', this.keydown)
        removeEventListener('resize', this.resize)
        this.track.remove()
    }
}
