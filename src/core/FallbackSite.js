import HeaderMenu from '../components/HeaderMenu.js'
import HeroMedia from '../components/HeroMedia.js'
import { PERSPECTIVES } from '../components/AboutIdeas.js'
import AboutProcess from '../components/AboutProcess.js'
import VisualExperiments from '../components/VisualExperiments.js'
import ProjectGallery from '../components/ProjectGallery.js'
import '../styles/fallback.css'

export default class FallbackSite {
    constructor() {
        this.root = document.documentElement
        this.header = document.querySelector('.header')
        this.components = []
        this.scroll = {
            scrollTo: target => target ? target.scrollIntoView() : window.scrollTo(0, 0),
            stop: () => this.root.classList.add('fallback-locked'),
            start: () => this.root.classList.remove('fallback-locked')
        }
    }

    setup() {
        this.root.classList.remove('is-loading')
        this.root.classList.add('no-gpu')
        this.header.classList.add('header--revealing')
        if (!document.getElementById('contact')) this.header.querySelector('a[href="#contact"]').href = '/#contact'
        this.components.push(new HeaderMenu(this.header, this.scroll))
        this.setupShowreel()
        this.setupProjects()
        this.setupPerspectives()

        let components = { 'hero-media': HeroMedia, 'about-process': AboutProcess, experiments: VisualExperiments }
        for (let element of document.querySelectorAll('[data-component]')) {
            let Component = components[element.dataset.component]
            if (Component) this.components.push(new Component(element, { scroll: this.scroll }))
        }
        this.components.forEach(component => component.setup())
        if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView()
    }

    setupShowreel() {
        let trigger = document.querySelector('.about-reel__trigger')
        let video = trigger?.querySelector('video')
        if (!video) return
        video.controls = true
        video.loop = false
        video.muted = false
        video.removeAttribute('muted')
        video.removeAttribute('aria-hidden')
        video.setAttribute('aria-label', 'Radiance showreel')
        trigger.replaceWith(video)
    }

    setupPerspectives() {
        let intro = document.querySelector('.about-ideas__intro')
        if (!intro) return
        for (let marker of intro.querySelectorAll('[data-perspective]')) {
            let details = document.createElement('details')
            let summary = document.createElement('summary')
            summary.textContent = marker.textContent
            details.append(summary, PERSPECTIVES[marker.dataset.perspective].description)
            intro.append(details)
        }
    }

    setupProjects() {
        let projects = document.querySelector('.projects')
        if (!projects) return
        projects.querySelector('.projects__intro').hidden = false
        projects.classList.add('project-grid')
        ProjectGallery.populate(projects)
    }

    destroy() {
        this.components.forEach(component => component.destroy())
        this.scroll.start()
    }
}
