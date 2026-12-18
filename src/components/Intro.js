import BlurReveal from './BlurReveal.js'
import BlobReveal from './BlobReveal.js'

//Reveals each [data-reveal] block in DOM order after the preloader starts its sweep
export default class Intro {
    constructor(element, { preloader, settings }) {
        this.preloader = preloader
        this.settings = settings.reveal
        this.reveals = [...element.querySelectorAll('[data-reveal]')].map(block => ({
            block,
            animation: block.hasAttribute('data-split-lines') ? null : block.dataset.reveal === 'blob'
                ? new BlobReveal(block, settings.preloader.revealDuration)
                : new BlurReveal(block, settings.reveal),
            afterHeader: block.dataset.reveal === 'after-header'
        }))
        this.revealTimers = []
        this.destroyed = false
    }

    async setup() {
        if (this.reveals.some(({ block }) => block.hasAttribute('data-split-lines'))) {
            await document.fonts.ready
            if (this.destroyed) return
            for (let reveal of this.reveals) {
                if (!reveal.block.hasAttribute('data-split-lines')) continue
                this.splitLines(reveal.block)
                reveal.animation = new BlurReveal(reveal.block, this.settings)
            }
        }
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

    replay() {
        this.reveals.forEach(({ animation, afterHeader }, index) => {
            animation.destroy()
            animation.setup()
            animation.playIn((index + Number(afterHeader)) * this.settings.cascade)
        })
    }

    splitLines(block) {
        let text = block.textContent
        let textNode = block.firstChild
        let words = [...text.matchAll(/\S+/g)]
        let range = document.createRange()
        let lines = []
        for (let word of words) {
            range.setStart(textNode, word.index)
            range.setEnd(textNode, word.index + word[0].length)
            let top = range.getBoundingClientRect().top
            let line = lines.at(-1)
            if (!line || Math.abs(line.top - top) > 1) {
                lines.push({ top, start: word.index, end: word.index + word[0].length })
            } else line.end = word.index + word[0].length
        }
        block.replaceChildren(...lines.map(({ start, end }) => {
            let line = document.createElement('span')
            line.setAttribute('data-line', '')
            line.textContent = text.slice(start, end)
            return line
        }))
    }

    destroy() {
        this.destroyed = true
        this.revealTimers.forEach(timer => clearTimeout(timer))
        this.reveals.forEach(({ animation }) => animation?.destroy())
    }
}
