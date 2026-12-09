import { animate } from 'motion'
import { REVEAL_EASE } from '../core/revealEase.js'

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg'
const MASK_MARGIN = 0.12
const MASK_FRONT_START = -0.18
const MASK_FRONT_END = 1.21
const MASK_EDGE_SAMPLES = 48
const MASK_FRONT_TILT = 0.11
const BLOB_PRIMARY_LOBES = 5
const BLOB_SECONDARY_LOBES = 9
const BLOB_PRIMARY_SIZE = 0.047
const BLOB_SECONDARY_SIZE = 0.022
const BLOB_PRIMARY_TRAVEL = 3.1
const BLOB_SECONDARY_TRAVEL = 4.3
const TAU = Math.PI * 2
let nextMaskId = 0

export default class BlobReveal {
    constructor(element, duration) {
        this.element = element
        this.duration = duration
        this.maskId = `headline-reveal-${++nextMaskId}`
    }

    setup() {
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
        let svg = document.createElementNS(SVG_NAMESPACE, 'svg')
        svg.setAttribute('width', '0')
        svg.setAttribute('height', '0')
        svg.setAttribute('aria-hidden', 'true')
        svg.style.position = 'absolute'
        svg.style.pointerEvents = 'none'
        svg.innerHTML = `
            <defs>
                <filter id="${this.maskId}-edge" x="-50%" y="-50%" width="200%" height="200%"
                    primitiveUnits="objectBoundingBox">
                    <feTurbulence type="fractalNoise" baseFrequency="7 11" numOctaves="2" seed="7" result="noise"/>
                    <feDisplacementMap in="SourceGraphic" in2="noise" scale="0.025" xChannelSelector="R" yChannelSelector="G"/>
                    <feGaussianBlur stdDeviation="0.006 0.011"/>
                </filter>
                <mask id="${this.maskId}" x="${-MASK_MARGIN}" y="${-MASK_MARGIN}"
                    width="${1 + MASK_MARGIN * 2}" height="${1 + MASK_MARGIN * 2}"
                    maskUnits="objectBoundingBox" maskContentUnits="objectBoundingBox" style="mask-type: alpha">
                    <path fill="white" filter="url(#${this.maskId}-edge)"/>
                </mask>
            </defs>`
        this.definitions = svg
        this.blob = svg.querySelector('path')
        this.draw(0)
        this.element.before(svg)
        let mask = `url("#${this.maskId}")`
        this.element.style.setProperty('-webkit-mask-image', mask)
        this.element.style.setProperty('mask-image', mask)
        this.element.classList.add('reveal-ready', 'blob-reveal-active')
    }

    draw(progress) {
        let front = MASK_FRONT_START + (MASK_FRONT_END - MASK_FRONT_START) * progress
        let left = MASK_FRONT_START - MASK_MARGIN
        let top = -MASK_MARGIN
        let bottom = 1 + MASK_MARGIN
        let path = `M${left} ${top}`
        let edge = vertical => {
            let primary = Math.sin(TAU * (vertical * BLOB_PRIMARY_LOBES - progress * BLOB_PRIMARY_TRAVEL))
            let secondary = Math.sin(TAU * (vertical * BLOB_SECONDARY_LOBES + progress * BLOB_SECONDARY_TRAVEL))
            return front + (vertical - 0.5) * MASK_FRONT_TILT
                + primary * BLOB_PRIMARY_SIZE + secondary * BLOB_SECONDARY_SIZE
        }
        path += `L${edge(top)} ${top}`
        for (let index = 0; index < MASK_EDGE_SAMPLES; index++) {
            let previous = top + index * (bottom - top) / MASK_EDGE_SAMPLES
            let next = top + (index + 1) * (bottom - top) / MASK_EDGE_SAMPLES
            let middle = (previous + next) / 2
            let previousX = edge(previous)
            let nextX = edge(next)
            let controlX = 2 * edge(middle) - (previousX + nextX) / 2
            path += `Q${controlX} ${middle} ${nextX} ${next}`
        }
        this.blob.setAttribute('d', `${path}L${left} ${bottom}Z`)
    }

    playIn(delay = 0) {
        if (!this.blob) {
            this.element.classList.add('reveal-ready')
            return
        }
        this.animation = animate(0, 1, {
            duration: this.duration,
            delay,
            ease: REVEAL_EASE,
            onUpdate: progress => this.draw(progress),
            onComplete: () => this.clearMask()
        })
    }

    clearMask() {
        this.element.style.removeProperty('-webkit-mask-image')
        this.element.style.removeProperty('mask-image')
        this.element.classList.remove('blob-reveal-active')
        this.definitions?.remove()
        this.definitions = null
        this.blob = null
    }

    destroy() {
        this.animation?.stop()
        this.clearMask()
    }
}
