import BlurReveal from './BlurReveal.js'
import BlobReveal from './BlobReveal.js'

//Reveals each [data-reveal] block in DOM order after the preloader starts its sweep
export default class Intro {
    constructor(element, { preloader, settings }) {
        this.preloader = preloader
        this.settings = settings.reveal
        this.reveals = [...element.querySelectorAll('[data-reveal]')].map(block => ({
            animation: block.dataset.reveal === 'blob'
                ? new BlobReveal(block, settings.preloader.revealDuration)
                : new BlurReveal(block, settings.reveal),
            afterHeader: block.dataset.reveal === 'after-header'
        }))
        this.revealTimers = []
        this.destroyed = false
    }

    async setup() {
        this.reveals.forEach(({ animation, afterHeader }) => {
            if (!afterHeader) animation.setup()
        })
        await this.preloader.revealing
        if (this.destroyed) return
        this.reveals.forEach(({ animation, afterHeader }, index) => {
            let delay = index * this.settings.cascade
            if (!afterHeader) {
                animation.playIn(delay)
                return
            }
            let timer = setTimeout(() => {
                animation.setup()
                animation.playIn()
            }, (delay + this.settings.cascade) * 1000)
            this.revealTimers.push(timer)
        })
    }

    destroy() {
        this.destroyed = true
        this.revealTimers.forEach(timer => clearTimeout(timer))
        this.reveals.forEach(({ animation }) => animation.destroy())
    }
}
