import { MathUtils } from 'three/webgpu'
import { cubicBezier } from 'motion'
import { easeReveal } from '../core/revealEase.js'
import AboutTorus from '../webgl/AboutTorus.js'
import BlurReveal from './BlurReveal.js'

export const PERSPECTIVES = {
    client: { angle: 5 / 6, description: 'The client\u2019s world, their goals, challenges, and what makes their work distinct.' },
    market: { angle: 1 / 2, description: 'Industry trends, cultural shifts, audience expectations, and emerging opportunities.' },
    radiance: { angle: 1 / 6, description: 'Our taste, experience, and point of view.' }
}
const COPY_FADE_PORTION = .35
const SVG_NAMESPACE = 'http://www.w3.org/2000/svg'
const COPY_ENTRY = .88
const COPY_REVEAL_DURATION_MULTIPLIER = .5
const FLIGHT_EASE = cubicBezier(.53, 0, .37, .97)

export default class AboutIdeas {
    constructor(element, { stage, settings }) {
        this.element = element
        this.stage = stage
        this.ideasStage = element.querySelector('.about-ideas__stage')
        this.diagram = element.querySelector('.about-ideas__diagram')
        this.description = element.querySelector('.about-ideas__perspective')
        this.reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
        this.revealBlocks = [...element.querySelectorAll('[data-reveal]')]
        this.reveals = this.reducedMotion.matches ? [] : this.revealBlocks.map(block => {
            let revealSettings = block.classList.contains('about-ideas__copy')
                ? { ...settings.reveal, duration: settings.reveal.duration * COPY_REVEAL_DURATION_MULTIPLIER }
                : settings.reveal
            return new BlurReveal(block, revealSettings)
        })
        this.events = new AbortController()
        this.hitRegions = document.createElementNS(SVG_NAMESPACE, 'svg')
        this.hitRegions.classList.add('about-ideas__regions')
        this.hitRegions.setAttribute('aria-hidden', 'true')
        this.flight = document.createElement('div')
        this.flight.className = 'about-ideas__flight'
        this.flight.hidden = true
        this.flight.setAttribute('aria-hidden', 'true')
        this.labels = [...element.querySelectorAll('[data-marker]')].map(button => {
            let name = button.dataset.marker
            let word = element.querySelector(`[data-perspective="${name}"]`)
            let overlay = document.createElement('span')
            overlay.textContent = word.textContent
            this.flight.append(overlay)
            let region = document.createElementNS(SVG_NAMESPACE, 'g')
            region.dataset.marker = name
            let polygon = document.createElementNS(SVG_NAMESPACE, 'polygon')
            region.append(polygon)
            let dots = Array.from({ length: 4 }, () => {
                let dot = document.createElementNS(SVG_NAMESPACE, 'circle')
                region.append(dot)
                return dot
            })
            this.hitRegions.append(region)
            return { name, button, word, overlay, region, polygon, dots }
        })
    }

    setup() {
        if (this.reveals.length) {
            this.reveals.forEach(reveal => reveal.setup())
            this.pendingReveal = true
            this.pendingCopy = true
        } else {
            this.revealBlocks.forEach(block => block.classList.add('reveal-ready'))
        }
        this.diagram.prepend(this.hitRegions)
        this.diagram.append(this.flight)
        let { signal } = this.events
        this.diagram.addEventListener('click', this.selectPerspective, { signal })
        this.diagram.addEventListener('pointerover', this.hoverPerspective, { signal })
        this.diagram.addEventListener('pointerout', this.leavePerspective, { signal })
        this.diagram.addEventListener('focusin', this.hoverPerspective, { signal })
        this.diagram.addEventListener('focusout', this.leavePerspective, { signal })
        document.addEventListener('pointerdown', event => {
            if (this.selected && !this.diagram.contains(event.target)) this.dismiss()
        }, { signal })
        document.addEventListener('keydown', event => {
            if (event.key === 'Escape' && this.selected) {
                event.stopPropagation()
                this.dismiss()
            }
        }, { signal })
        this.observer = new IntersectionObserver(([entry]) => {
            this.inView = entry.isIntersecting
            if (this.inView && !this.torus && !this.torusFailed) {
                try {
                    this.torus = new AboutTorus(this.stage)
                    this.torus.setup(Object.fromEntries(Object.entries(PERSPECTIVES).map(([name, perspective]) => [name, perspective.angle])))
                } catch (error) {
                    this.torus?.destroy()
                    this.torus = null
                    this.torusFailed = true
                    console.error('About torus setup failed', error)
                }
            }
            this.update(0)
        }, { rootMargin: '10% 0px' })
        this.observer.observe(this.diagram)
        this.layoutObserver = new ResizeObserver(this.resize)
        this.layoutObserver.observe(this.element)
        this.layoutObserver.observe(this.ideasStage)
        this.stage.add(this)
        this.resize()
    }

    hoverPerspective = event => {
        if (event.pointerType === 'touch' || this.pinned) return
        let marker = event.target.closest('[data-marker]')
        if (marker || this.description.contains(event.target)) clearTimeout(this.closeTimer)
        if (marker) this.showPerspective(marker.dataset.marker)
    }

    leavePerspective = event => {
        if (this.pinned) return
        if (event.relatedTarget?.closest?.('[data-marker], .about-ideas__perspective')) return
        clearTimeout(this.closeTimer)
        this.closeTimer = setTimeout(() => this.showPerspective(null), 180)
    }

    selectPerspective = event => {
        let marker = event.target.closest('[data-marker]')
        if (!marker) return
        if (this.pinned === marker.dataset.marker) return this.dismiss()
        clearTimeout(this.closeTimer)
        this.pinned = marker.dataset.marker
        this.showPerspective(this.pinned)
    }

    dismiss() {
        clearTimeout(this.closeTimer)
        this.pinned = null
        this.showPerspective(null)
    }

    showPerspective(name) {
        if (name === this.selected) return
        this.selected = name
        this.description.hidden = !name
        this.description.replaceChildren()
        if (name) {
            let title = document.createElement('strong')
            title.textContent = this.labels.find(label => label.name === name).button.textContent
            this.description.append(title, document.createTextNode(PERSPECTIVES[name].description))
        }
        for (let { name: label, button, region } of this.labels) {
            button.setAttribute('aria-expanded', String(name === label))
            region.classList.toggle('is-active', name === label)
        }
        this.torus?.highlight(name)
    }

    positionRegions(bounds, popupWidth, popupHeight) {
        let regions = this.labels.map(label => ({
            label, section: this.torus.projectSection(PERSPECTIVES[label.name].angle, bounds)
        })).sort((first, second) => second.section.depth - first.section.depth)
        regions.forEach(({ label, section }, index) => {
            if (this.hitRegions.children[index] !== label.region) this.hitRegions.insertBefore(label.region, this.hitRegions.children[index])
            label.polygon.setAttribute('points', section.outline.map(point => `${point.x.toFixed(2)},${point.y.toFixed(2)}`).join(' '))
            section.markers.forEach((point, markerIndex) => {
                let dot = label.dots[markerIndex]
                dot.setAttribute('cx', point.x)
                dot.setAttribute('cy', point.y)
                dot.setAttribute('r', point.visible ? Math.max(2, 2.5 * this.torus.scale) : 0)
            })
            if (this.selected !== label.name) return
            let anchor = section.markers.filter(point => point.visible).sort((a, b) => a.depth - b.depth)[0]
            if (!anchor) return
            let left = anchor.x >= bounds.width / 2 ? anchor.x + 6 : anchor.x - popupWidth - 6
            let top = anchor.y >= bounds.height / 2 ? anchor.y + 6 : anchor.y - popupHeight - 6
            this.description.style.left = MathUtils.clamp(left, 4, bounds.width - popupWidth - 4) + 'px'
            this.description.style.top = MathUtils.clamp(top, 4, bounds.height - popupHeight - 4) + 'px'
        })
    }

    resize = () => {
        let copy = this.element.querySelector('.about-ideas__copy').getBoundingClientRect()
        let height = document.documentElement.clientHeight
        let limit = Math.max(0, document.scrollingElement.scrollHeight - height)
        let heading = this.revealBlocks[0].getBoundingClientRect()
        this.revealStart = window.scrollY + heading.top + heading.height / 2 - height / 2
        this.copyStart = window.scrollY + copy.top - height * COPY_ENTRY
        let diagram = this.diagram.getBoundingClientRect()
        this.flightStart = window.scrollY + copy.top + copy.height / 2 - height / 2
        let diagramCenter = window.scrollY + diagram.top + diagram.height / 2 - height / 2
        this.flightDistance = Math.max(1, Math.min(diagramCenter, limit) - this.flightStart)
    }

    update(delta) {
        if (this.pendingReveal && window.scrollY >= this.revealStart) {
            this.pendingReveal = false
            this.reveals[0].playIn()
        }
        if (this.pendingCopy && window.scrollY >= this.copyStart) {
            this.pendingCopy = false
            this.reveals[1].playIn()
        }
        if (!this.torus) return
        this.stage.diagramVisible = this.inView
        this.torus.group.visible = this.inView
        if (!this.inView) return

        let bounds = this.diagram.getBoundingClientRect()
        let viewport = this.stage.canvas.getBoundingClientRect()
        if (!bounds.width || !viewport.height) return
        if (!this.torus.rendered) {
            this.torus.layout(bounds, viewport, 0, false)
            return
        }
        if (this.diagramScale !== this.torus.scale) {
            this.diagramScale = this.torus.scale
            this.diagram.style.setProperty('--diagram-unit', `${this.diagramScale}px`)
        }
        let progress = this.reducedMotion.matches ? 1 : MathUtils.clamp((window.scrollY - this.flightStart) / this.flightDistance, 0, 1)
        let settled = progress >= 1 - .5 / this.flightDistance
        let flying = progress > 0 && !settled
        let popupWidth = this.selected ? this.description.offsetWidth : 0
        let popupHeight = this.selected ? this.description.offsetHeight : 0
        let placements = this.labels.map(label => ({
            ...label,
            horizontalInset: label.button.offsetWidth / 2,
            buttonHeight: flying ? label.button.offsetHeight : 0,
            fontSize: flying ? getComputedStyle(label.word).fontSize : null,
            source: flying ? label.word.getBoundingClientRect() : null
        }))

        this.torus.layout(bounds, viewport, delta, !this.reducedMotion.matches)
        this.diagram.setAttribute('data-live', '')
        this.diagram.toggleAttribute('data-settled', settled)
        this.element.style.setProperty('--about-copy-opacity', this.reducedMotion.matches ? 1 : 1 - easeReveal(MathUtils.clamp(progress / COPY_FADE_PORTION, 0, 1)))
        this.element.style.setProperty('--about-word-opacity', this.reducedMotion.matches || (!flying && !settled) ? 1 : 0)
        this.flight.hidden = !flying
        this.positionRegions(bounds, popupWidth, popupHeight)

        let flightProgress = FLIGHT_EASE(progress)
        for (let { name, button, overlay, horizontalInset, source, buttonHeight, fontSize } of placements) {
            let point = this.torus.projectLabel(PERSPECTIVES[name].angle, bounds, horizontalInset * 2)
            point.x = MathUtils.clamp(point.x, horizontalInset, bounds.width - horizontalInset)
            button.style.transform = `translate(${point.x}px, ${point.y}px) translate(-50%, -50%)`
            if (!source) continue
            let x = MathUtils.lerp(source.left + source.width / 2 - bounds.left, point.x, flightProgress)
            let y = MathUtils.lerp(source.top + source.height / 2 - bounds.top, point.y, flightProgress)
            let scale = MathUtils.lerp(1, buttonHeight / Math.max(1, source.height), flightProgress)
            overlay.style.fontSize = fontSize
            overlay.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${scale})`
        }
    }

    renderBackground(renderer) {
        this.torus?.render(renderer)
    }

    destroy() {
        this.events.abort()
        this.stage.diagramVisible = false
        this.reveals.forEach(reveal => reveal.destroy())
        this.observer.disconnect()
        this.layoutObserver.disconnect()
        this.stage.remove(this)
        this.torus?.destroy()
        clearTimeout(this.closeTimer)
        this.hitRegions.remove()
        this.flight.remove()
        this.diagram.removeAttribute('data-live')
        this.diagram.removeAttribute('data-settled')
        this.element.style.removeProperty('--about-copy-opacity')
        this.element.style.removeProperty('--about-word-opacity')
        this.showPerspective(null)
    }
}

