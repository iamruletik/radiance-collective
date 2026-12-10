import Lenis from 'lenis'
import { Core } from '@unseenco/taxi'
import settings from './settings.json'
import Stage from './core/Stage.js'
import Preloader from './core/Preloader.js'
import Halo from './webgl/Halo.js'
import HaloTimeline from './webgl/HaloTimeline.js'
import HaloSlider from './webgl/HaloSlider.js'
import Fade from './transitions/Fade.js'
import Showreel from './components/Showreel.js'
import Awards from './webgl/Awards.js'
import Clients from './components/Clients.js'
import Intro from './components/Intro.js'
import InterfaceSounds from './core/InterfaceSounds.js'
import HomeScrollLoop from './core/HomeScrollLoop.js'
import HeaderMenu from './components/HeaderMenu.js'
import PowderLook from './variants/powder/PowderLook.js'
import HeroMedia from './components/HeroMedia.js'

history.scrollRestoration = 'manual'
new InterfaceSounds().setup()

//Dev only, delete at release. Loads before modules so stored tweaks apply from the first frame
const debug = new URLSearchParams(location.search).has('debug') ? new (await import('./core/Debug.js')).default(settings) : null

const stage = new Stage(document.querySelector('canvas.webgl'), settings.stage)
await stage.setup()

//Driven by the stage loop so WebGL always reads this frame's scroll
const lenis = new Lenis(settings.scroll)
const homeScrollLoop = new HomeScrollLoop(lenis)
const scroll = {
    update: (delta, elapsed) => {
        homeScrollLoop.update()
        lenis.raf(elapsed * 1000)
    },
    resize: () => homeScrollLoop.resize()
}
const getScroll = () => lenis.scroll / stage.height

const halo = new Halo(settings.halo)
halo.setup()
stage.scene.add(halo.mesh)

const haloTimeline = new HaloTimeline(halo, settings.haloTimeline, stage, getScroll, () => homeScrollLoop.range(stage.height))
const getSectionScroll = section => getScroll() - (haloTimeline.sections[section] ?? 0) //Viewports since a [data-halo-section] reached the top
const haloSlider = new HaloSlider(halo, settings.haloSlider, stage, () => getSectionScroll(settings.haloSlider.section))
const preloader = new Preloader(halo, settings.preloader)
haloTimeline.setup()
haloSlider.setup()
preloader.setup()

//Everything the site needs before it shows
preloader.wait(halo.loaded)
preloader.wait(haloSlider.preload())
preloader.wait(document.fonts.ready.then(() => haloTimeline.measure())) //Fonts shift the layout the halo measures

stage.add(scroll, haloTimeline, preloader)
const powder = new PowderLook(stage, halo, haloTimeline, settings.halo)
powder.setup()
preloader.wait(powder.warmTransitions())
debug?.setup({ stage, halo, haloTimeline, powder })

lenis.stop()
preloader.play().then(() => lenis.start())

//Pages, keyed by data-page: the halo timeline they play and the WebGL modules they run. Unlisted pages get the halo in the header
const PAGES = {
    home: { timeline: 'home', modules: [haloSlider], loop: true }
}
const DEFAULT_PAGE = { timeline: 'header', modules: [] }

//DOM components, mounted per page from <section data-component="name">, each gets the element and this context
const COMPONENTS = { intro: Intro, 'hero-media': HeroMedia, showreel: Showreel, clients: Clients, awards: Awards }
const context = { stage, halo, haloTimeline, preloader, getScroll, settings, scroll: lenis }

//The header lives outside the pages, so its intro mounts once
const header = document.querySelector('.header')
new Intro(header, context).setup()
const headerMenu = new HeaderMenu(header, lenis)
headerMenu.setup()

let pageModules = [], components = []
const showPage = (content) => {
    const page = PAGES[content.dataset.page] ?? DEFAULT_PAGE
    stage.remove(...pageModules)
    pageModules.forEach(module => module.hide?.())
    pageModules = page.modules
    stage.add(...pageModules)
    haloTimeline.play(page.timeline)

    components.forEach(component => component.destroy())
    components = [...content.querySelectorAll('[data-component]')]
        .filter(element => COMPONENTS[element.dataset.component])
        .map(element => new COMPONENTS[element.dataset.component](element, context))
    if (page.loop) homeScrollLoop.setup(content)
    components.forEach(component => component.setup())
    haloTimeline.measure()
}

//Router
const router = new Core({ transitions: { default: Fade } })

router.on('NAVIGATE_OUT', () => {
    headerMenu.setOpen(false)
    lenis.stop()
})
router.on('NAVIGATE_IN', ({ to }) => {
    homeScrollLoop.destroy()
    lenis.scrollTo(0, { immediate: true, force: true })
    showPage(to.content)
})
router.on('NAVIGATE_END', () => {
    lenis.start()
    if (location.hash) headerMenu.scrollTo(location.hash)
})

showPage(document.querySelector('[data-page]'))
