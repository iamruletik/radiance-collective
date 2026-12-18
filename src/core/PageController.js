import HaloSlider from '../webgl/HaloSlider.js'
import Awards from '../webgl/Awards.js'
import ProjectGallery from '../components/ProjectGallery.js'
import Clients from '../components/Clients.js'
import Intro from '../components/Intro.js'
import HomeScrollLoop from './HomeScrollLoop.js'
import VisualExperiments from '../components/VisualExperiments.js'
import HeroMedia from '../components/HeroMedia.js'
import AboutShowreel from '../components/AboutShowreel.js'
import AboutIdeas from '../components/AboutIdeas.js'
import AboutProcess from '../components/AboutProcess.js'
import CapabilitiesReveal from '../components/CapabilitiesReveal.js'

const COMPONENTS = {
    intro: Intro, 'hero-media': HeroMedia, clients: Clients, awards: Awards,
    'about-showreel': AboutShowreel, 'about-ideas': AboutIdeas, 'about-process': AboutProcess,
    experiments: VisualExperiments, 'project-gallery': ProjectGallery,
    'capabilities-reveal': CapabilitiesReveal
}

export default class PageController {
    constructor(context) {
        this.context = context
        this.components = []
    }

    setup(content, initial = false) {
        this.destroy()
        this.content = content
        let { scroll, haloTimeline, settings } = this.context
        let home = content.dataset.page === 'home'
        if (!initial) scroll.scrollTo(0, { immediate: true, force: true })
        this.headerPreloading = initial && !home
        haloTimeline.play(home ? 'home' : this.headerPreloading ? 'aboutPreloader' : 'header')

        let pageReady = new Promise(resolve => { this.resolveReady = resolve })
        let context = { ...this.context, pageReady }
        for (let element of content.querySelectorAll('[data-component]')) {
            let Component = COMPONENTS[element.dataset.component]
            if (Component) this.components.push(new Component(element, context))
        }
        if (home) {
            this.loop = new HomeScrollLoop(scroll, haloTimeline, settings)
            this.loop.setup(content, this.components.find(component => component instanceof Intro))
            this.mountSlider()
        }
        this.components.forEach(component => component.setup())
        this.measure()
    }

    mountSlider() {
        let { stage, halo, haloTimeline, settings, getScroll, preloader } = this.context
        if (!this.slider) {
            let getSectionScroll = () => getScroll() - (haloTimeline.sections[settings.haloSlider.section] ?? 0)
            this.slider = new HaloSlider(halo, settings.haloSlider, stage, getSectionScroll)
            this.slider.setup()
            preloader.wait(this.slider.load())
        }
        this.slider.mount(this.content)
        stage.add(this.slider)
    }

    measure() {
        this.context.scroll.resize()
        this.context.haloTimeline.measure()
    }

    finish() {
        if (this.headerPreloading) {
            this.headerPreloading = false
            this.context.haloTimeline.play('header')
        }
        this.resolveReady?.()
        this.resolveReady = null
    }

    destroy() {
        this.loop?.destroy()
        this.loop = null
        this.components.forEach(component => component.destroy())
        this.components = []
        //Keep GPU resources cached across visits, detach only the current page.
        if (this.slider && this.content?.dataset.page === 'home') {
            this.context.stage.remove(this.slider)
            this.slider.hide()
            this.slider.unmount()
        }
        this.content = null
        this.resolveReady = null
    }
}
