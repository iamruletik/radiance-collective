import { animate } from 'motion'
import BlobReveal from './BlobReveal.js'
import BlurReveal from './BlurReveal.js'
import Intro from './Intro.js'

const HEADLINE_VISIBILITY = .35
const FIRST_NUMBER_SCROLL = .12
const FADE_DURATION = 0.7

export default class CapabilitiesReveal {
    constructor(element, context) {
        this.page = element.closest('[data-page]')
        this.settings = context.settings
        this.pageReady = context.pageReady
        this.context = context
        this.reveals = []
        this.animations = []
        this.destroyed = false
    }

    async setup() {
        if (!this.page) return
        await document.fonts.ready
        if (this.destroyed) return

        let openingHeadline = this.page.querySelector('.capabilities__headline-text')
        let headlines = this.page.querySelectorAll('.capabilities__grid-item h1, .footer__headline > span')
        this.page.querySelector('.footer__headline')?.classList.add('reveal-ready')
        let copy = this.page.querySelectorAll('.capabilities__item-label, .capabilities__item-text, .footer__story, .footer__email, .footer__contact p')
        let rows = this.page.querySelectorAll('.capabilities__list-point')
        let numbers = this.page.querySelectorAll('.capabilities__number')
        let reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches

        if (reducedMotion) {
            ;[openingHeadline, ...headlines, ...copy, ...rows, ...numbers].filter(Boolean).forEach(element => element.classList.add('reveal-ready'))
            return
        }

        this.observer = new IntersectionObserver(entries => {
            for (let entry of entries) {
                if (!entry.isIntersecting) continue
                if (entry.target.matches('.capabilities__grid-item h1') && entry.intersectionRatio < HEADLINE_VISIBILITY) continue
                this.observer.unobserve(entry.target)
                let reveal = this.reveals.find(item => item.element === entry.target)
                this.play(reveal)
            }
        }, { threshold: [0, HEADLINE_VISIBILITY] })

        if (openingHeadline) this.register(openingHeadline, new BlurReveal(openingHeadline, this.settings.reveal))
        headlines.forEach(element => this.register(element, new BlobReveal(element, this.settings.preloader.revealDuration)))
        copy.forEach(element => {
            if (element.classList.contains('capabilities__item-text')) {
                element.textContent = element.textContent.replace(/\s+/g, ' ').trim()
                Intro.prototype.splitLines(element)
            } else this.wrapLine(element)
            this.register(element, new BlurReveal(element, this.settings.reveal))
        })
        rows.forEach(element => {
            ;[...element.children].forEach(child => this.wrapLine(child))
            this.register(element, new BlurReveal(element, this.settings.reveal))
        })
        this.context.scroll.resize()
        this.context.haloTimeline.measure()
        numbers.forEach(element => {
            element.style.opacity = '0'
            element.classList.add('reveal-ready')
            this.reveals.push({ element, fade: true })
            if (element !== numbers[0]) return this.observer.observe(element)
            this.observeFirst = () => {
                if (scrollY < innerHeight * FIRST_NUMBER_SCROLL) return
                removeEventListener('scroll', this.observeFirst)
                this.observer.observe(element)
            }
            addEventListener('scroll', this.observeFirst, { passive: true })
            this.observeFirst()
        })
    }

    wrapLine(element) {
        let line = document.createElement('span')
        line.setAttribute('data-line', '')
        line.append(...element.childNodes)
        element.append(line)
    }

    register(element, animation, delay = 0) {
        animation.setup()
        this.reveals.push({ element, animation, delay })
        this.observer.observe(element)
    }

    async play(reveal) {
        await this.pageReady
        if (this.destroyed || !reveal) return
        if (reveal.fade) {
            this.animations.push(animate(reveal.element, { opacity: [0, 1] }, { duration: FADE_DURATION }))
        } else reveal.animation.playIn(reveal.delay)
    }

    destroy() {
        this.destroyed = true
        removeEventListener('scroll', this.observeFirst)
        this.observer?.disconnect()
        this.reveals.forEach(reveal => reveal.animation?.destroy())
        this.animations.forEach(animation => animation.stop())
    }
}
