const STEP_DURATION = 2000

export default class AboutProcess {
    constructor(element) {
        this.element = element
        this.items = [...element.querySelectorAll('.about-process__item')]
        this.activeIndex = 0
        this.elapsed = 0
        this.previousTime = 0
        this.frame = 0
        this.reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
        this.observer = new IntersectionObserver(([entry]) => {
            this.visible = entry.isIntersecting
            this.syncAnimation()
        })
    }

    setup() {
        if (!this.items.length) return
        this.reducedMotion.addEventListener('change', this.syncAnimation)
        document.addEventListener('visibilitychange', this.syncAnimation)
        this.observer.observe(this.element)
    }

    syncAnimation = () => {
        cancelAnimationFrame(this.frame)
        this.frame = 0
        this.previousTime = 0
        if (!this.visible || document.hidden || this.reducedMotion.matches) return
        this.frame = requestAnimationFrame(this.update)
    }

    update = time => {
        if (this.previousTime) this.elapsed += time - this.previousTime
        this.previousTime = time
        if (this.elapsed >= STEP_DURATION) {
            this.elapsed %= STEP_DURATION
            this.items[this.activeIndex].classList.remove('is-active')
            this.items[this.activeIndex].querySelector('p').hidden = true
            this.items[this.activeIndex].style.removeProperty('--process-progress')
            this.activeIndex = (this.activeIndex + 1) % this.items.length
            this.items[this.activeIndex].classList.add('is-active')
            this.items[this.activeIndex].querySelector('p').hidden = false
        }
        this.items[this.activeIndex].style.setProperty('--process-progress', this.elapsed / STEP_DURATION)
        this.frame = requestAnimationFrame(this.update)
    }

    destroy() {
        cancelAnimationFrame(this.frame)
        this.observer.disconnect()
        this.reducedMotion.removeEventListener('change', this.syncAnimation)
        document.removeEventListener('visibilitychange', this.syncAnimation)
    }
}
