import Lenis from 'lenis'
import { Core } from '@unseenco/taxi'
import settings from './settings.json'
import Stage from './core/Stage.js'
import Preloader from './core/Preloader.js'
import Halo from './webgl/Halo.js'
import HaloTimeline from './webgl/HaloTimeline.js'
import HaloSlider from './webgl/HaloSlider.js'
import Fade from './transitions/Fade.js'
import MenuTransition from './transitions/MenuTransition.js'
import Showreel from './components/Showreel.js'
import Awards from './webgl/Awards.js'
import Clients from './components/Clients.js'
import BlurReveal from './components/BlurReveal.js'
import Intro from './components/Intro.js'
import InterfaceSounds from './core/InterfaceSounds.js'
import HomeScrollLoop from './core/HomeScrollLoop.js'
import HeaderMenu from './components/HeaderMenu.js'
import { MATERIALS } from './variants/powder/materials.js'
import PowderLook from './variants/powder/PowderLook.js'
import VisualExperiments from './components/VisualExperiments.js'
import HaloTeleport from './components/HaloTeleport.js'
import HeroMedia from './components/HeroMedia.js'
import AboutShowreel from './components/AboutShowreel.js'
import AboutIdeas from './components/AboutIdeas.js'
import Scrollbar from './components/Scrollbar.js'
import AboutProcess from './components/AboutProcess.js'
import CapabilitiesReveal from './components/CapabilitiesReveal.js'

history.scrollRestoration = 'manual'
let sounds = new InterfaceSounds()
sounds.setup()

settings.halo.material = MATERIALS['Orange Peach']

//Dev only, delete at release. Loads before modules so stored tweaks apply from the first frame
const debug = new URLSearchParams(location.search).has('debug') ? new (await import('./core/Debug.js')).default(settings) : null

const stage = new Stage(document.querySelector('canvas.webgl'), settings.stage)
await stage.setup()

//Driven by the stage loop so WebGL always reads this frame's scroll
const lenis = new Lenis(settings.scroll)
const scrollbar = new Scrollbar(lenis)
scrollbar.setup()
let homeScrollLoop
const scroll = {
    update: (delta, elapsed) => {
        lenis.raf(elapsed * 1000)
        scrollbar.update()
    }
}
const getScroll = () => lenis.scroll / stage.height

const halo = new Halo(settings.halo)
halo.setup()
stage.scene.add(halo.mesh)

const haloTimeline = new HaloTimeline(halo, settings.haloTimeline, stage, getScroll)
homeScrollLoop = new HomeScrollLoop(lenis, haloTimeline, settings)
const getSectionScroll = section => getScroll() - (haloTimeline.sections[section] ?? 0) //Viewports since a [data-halo-section] reached the top
const haloSlider = new HaloSlider(halo, settings.haloSlider, stage, () => getSectionScroll(settings.haloSlider.section))
const preloader = new Preloader(halo, settings.preloader)
haloTimeline.setup()
haloSlider.setup()
preloader.setup()

//Everything the site needs before it shows
preloader.wait(halo.loaded)
preloader.wait(haloSlider.load())
preloader.wait(document.fonts.ready.then(() => haloTimeline.measure())) //Fonts shift the layout the halo measures
let aboutShowreel = document.querySelector('[data-page="about"] .about-reel__trigger video')
if (aboutShowreel) {
    preloader.wait(new Promise((resolve, reject) => {
        if (aboutShowreel.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) return resolve()
        let onLoaded = () => { cleanup(); resolve() }
        let onError = () => { cleanup(); reject(aboutShowreel.error ?? new Error('About showreel failed to load')) }
        let cleanup = () => {
            aboutShowreel.removeEventListener('loadeddata', onLoaded)
            aboutShowreel.removeEventListener('error', onError)
        }
        aboutShowreel.addEventListener('loadeddata', onLoaded, { once: true })
        aboutShowreel.addEventListener('error', onError, { once: true })
        if (aboutShowreel.error) return onError()
        aboutShowreel.preload = 'auto'
        aboutShowreel.load()
    }))
}

stage.add(scroll, haloTimeline, preloader)
const powder = new PowderLook(stage, halo, haloTimeline, settings.halo)
powder.setup()
powder.onHaloClick = () => sounds.playMenuNote()
preloader.wait(powder.warmTransitions())
debug?.setup({ stage, halo, haloTimeline, powder })

lenis.stop()
let introFinished

//Pages, keyed by data-page: the halo timeline they play and the WebGL modules they run. Unlisted pages get the halo in the header
const PAGES = {
    home: { timeline: 'home', modules: [haloSlider], loop: true }
}
const DEFAULT_PAGE = { timeline: 'header', modules: [] }

//DOM components, mounted per page from <section data-component="name">, each gets the element and this context
const COMPONENTS = {
    intro: Intro, 'hero-media': HeroMedia, showreel: Showreel, clients: Clients, awards: Awards,
    'about-showreel': AboutShowreel, 'about-ideas': AboutIdeas, 'about-process': AboutProcess,
    experiments: VisualExperiments,
    'capabilities-reveal': CapabilitiesReveal
}
const context = { stage, halo, haloTimeline, preloader, getScroll, settings, scroll: lenis }

//The header lives outside the pages, so its intro mounts once
const header = document.querySelector('.header')
let headerBlocks = [...header.querySelectorAll('[data-reveal]')]
header.after(headerBlocks[1])
let headerReveals = headerBlocks.map(block => new BlurReveal(block, settings.reveal))
let headlineObserver
function setupHeader(content) {
    headlineObserver?.disconnect()
    let headline = content.querySelector('.hero__headline')
    headerReveals[1].lines[0].textContent = headline ? 'Design Collective' : content.dataset.page === 'about' ? 'About' : 'Capabilities'
    let experiments = content.dataset.page === 'experiments'
    document.documentElement.toggleAttribute('data-experiments', experiments)
    if (experiments) headerReveals[1].lines[0].textContent = ''
    let visible = false
    headerReveals.forEach(animation => {
        animation.stop()
        animation.setup()
        animation.element.inert = true
        animation.element.style.visibility = 'hidden'
    })
    function toggle(show) {
        if (visible === show) return
        visible = show
        headerReveals.forEach(animation => {
            animation.element.inert = !show
            animation.element.style.visibility = 'visible'
            if (show) animation.playIn()
            else animation.playOut()
        })
    }
    Promise.resolve().then(() => introFinished).then(() => {
        if (!content.isConnected || content !== activeContent) return
        if (!headline) return toggle(true)
        headlineObserver = new IntersectionObserver(([entry]) => toggle(entry.boundingClientRect.bottom <= 0))
        headlineObserver.observe(headline)
    })
}
let activeContent
preloader.revealing.then(() => header.classList.add('header--revealing'))
const headerMenu = new HeaderMenu(header, lenis)
headerMenu.setup()

let pageModules = [], components = [], headerPreloading = false
const showPage = (content, resetScroll = false) => {
    context.pageReady = resetScroll
        ? new Promise(resolve => { context.finishTransition = resolve })
        : Promise.resolve().then(() => introFinished)
    activeContent = content
    setupHeader(content)
    homeScrollLoop.destroy()
    components.forEach(component => component.destroy())
    if (resetScroll) lenis.scrollTo(0, { immediate: true, force: true })

    const page = PAGES[content.dataset.page] ?? DEFAULT_PAGE
    stage.remove(...pageModules)
    pageModules.forEach(module => module.hide?.())
    pageModules = page.modules
    stage.add(...pageModules)
    headerPreloading = !resetScroll && page.timeline === 'header'
    haloTimeline.play(headerPreloading ? 'aboutPreloader' : page.timeline)

    components = [...content.querySelectorAll('[data-component]')]
        .filter(element => COMPONENTS[element.dataset.component])
        .map(element => new COMPONENTS[element.dataset.component](element, context))
    if (page.loop) homeScrollLoop.setup(content, components.find(component => component instanceof Intro))
    haloSlider.mount(content)
    components.forEach(component => component.setup())
    lenis.resize()
    haloTimeline.measure()
}

//Router
const router = new Core({ transitions: { default: Fade, menu: MenuTransition } })

let teleport = new HaloTeleport(context, powder, sounds, router)
teleport.setup()

router.on('NAVIGATE_OUT', ({ trigger }) => {
    if (trigger?.dataset?.transition === 'menu') MenuTransition.prepare(headerMenu.ellipse, trigger)
    headerMenu.setOpen(false)
    if (trigger?.dataset?.transition === 'menu') headerMenu.finishAnimation()
    lenis.stop()
})
router.on('NAVIGATE_IN', ({ to }) => {
    showPage(to.renderer.content, true)
})
router.on('NAVIGATE_END', () => {
    context.finishTransition?.()
    context.finishTransition = null
    lenis.resize()
    haloTimeline.measure()
    lenis.start()
    if (location.hash) headerMenu.scrollTo(location.hash)
})

showPage(document.querySelector('[data-page]'))
introFinished = preloader.play()
introFinished.then(() => {
    if (!headerPreloading) return
    headerPreloading = false
    haloTimeline.play('header')
})
introFinished.then(() => {
    lenis.start()
    if (location.hash) headerMenu.scrollTo(location.hash)
})
