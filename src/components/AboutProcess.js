const FINISH_RATE = 3

export default class AboutProcess {
    constructor(element) {
        this.element = element
        this.items = [...element.querySelectorAll('.about-process__item')]
        this.videos = [...element.querySelectorAll('video')]
        this.buttons = this.items.map(item => item.querySelector('button'))
        this.playingIndex = 0
        this.queuedIndex = null
        this.events = new AbortController()
        this.reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
        this.observer = new IntersectionObserver(([entry]) => {
            this.visible = entry.isIntersecting
            this.syncPlayback()
        })
    }

    setup() {
        if (!this.items.length || this.items.length !== this.videos.length) return
        let { signal } = this.events
        this.buttons.forEach((button, index) => {
            button.addEventListener('click', () => this.select(index), { signal })
            let video = this.videos[index]
            video.muted = true
            video.addEventListener('ended', () => {
                if (index !== this.playingIndex) return
                if (this.reducedMotion.matches && this.queuedIndex === null) {
                    this.manual = false
                    return
                }
                this.activate(this.queuedIndex ?? (index + 1) % this.items.length)
            }, { signal })
            video.addEventListener('error', () => {
                if (index === this.playingIndex && this.queuedIndex !== null) this.activate(this.queuedIndex)
            }, { signal })
        })
        this.reducedMotion.addEventListener('change', this.syncPlayback, { signal })
        document.addEventListener('visibilitychange', this.syncPlayback, { signal })
        this.activate(0)
        this.observer.observe(this.element.querySelector('.about-process__visual'))
    }

    select(index) {
        let current = this.videos[this.playingIndex]
        this.manual = true
        if (current.paused || current.ended || current.error) {
            this.activate(index)
            return
        }
        this.queuedIndex = index === this.playingIndex ? null : index
        this.showItem(index)
        current.playbackRate = this.queuedIndex === null ? 1 : FINISH_RATE
        this.videos[this.queuedIndex ?? (this.playingIndex + 1) % this.videos.length].preload = 'auto'
    }

    showItem(index) {
        this.items.forEach((item, position) => {
            let active = position === index
            item.classList.toggle('is-active', active)
            item.querySelector('p').hidden = !active
            item.style.removeProperty('--process-progress')
            this.buttons[position].setAttribute('aria-current', active ? 'step' : 'false')
        })
    }

    activate(index) {
        let previous = this.videos[this.playingIndex]
        previous.pause()
        previous.playbackRate = 1
        this.playingIndex = index
        this.queuedIndex = null
        this.showItem(index)
        this.videos.forEach((clip, position) => clip.classList.toggle('is-active', position === index))
        let video = this.videos[index]
        if (video.currentTime) video.currentTime = 0
        this.syncPlayback()
    }

    syncPlayback = () => {
        cancelAnimationFrame(this.frame)
        let video = this.videos[this.playingIndex]
        if (!this.visible || document.hidden || (this.reducedMotion.matches && !this.manual)) {
            video.pause()
            return
        }
        let next = this.queuedIndex ?? (this.playingIndex + 1) % this.videos.length
        this.videos[next].preload = 'auto'
        video.play().then(() => {
            if (video !== this.videos[this.playingIndex] || video.paused || this.events.signal.aborted) return
            cancelAnimationFrame(this.frame)
            this.update()
        }).catch(error => {
            if (error.name !== 'AbortError' && !this.events.signal.aborted) {
                if (video === this.videos[this.playingIndex] && this.queuedIndex !== null) this.activate(this.queuedIndex)
            }
        })
    }

    update = () => {
        let video = this.videos[this.playingIndex]
        if (video.paused || video.ended) return
        if (this.queuedIndex === null && Number.isFinite(video.duration) && video.duration > 0) {
            this.items[this.playingIndex].style.setProperty('--process-progress', video.currentTime / video.duration)
        }
        this.frame = requestAnimationFrame(this.update)
    }

    destroy() {
        this.events.abort()
        cancelAnimationFrame(this.frame)
        this.observer.disconnect()
        this.videos.forEach(video => video.pause())
    }
}
