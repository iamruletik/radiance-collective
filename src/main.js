import FallbackSite from './core/FallbackSite.js'
import Lenis from 'lenis'
import { Core } from '@unseenco/taxi'
import settings from './settings.json'
import PageController from './core/PageController.js'
import Stage from './core/Stage.js'
import Preloader from './core/Preloader.js'
import Halo from './webgl/Halo.js'
import HaloTimeline from './webgl/HaloTimeline.js'
import Fade from './transitions/Fade.js'
import MenuTransition from './transitions/MenuTransition.js'
import BlurReveal from './components/BlurReveal.js'
import InterfaceSounds from './core/InterfaceSounds.js'
import HeaderMenu from './components/HeaderMenu.js'
import { MATERIALS } from './variants/powder/materials.js'
import PowderLook from './variants/powder/PowderLook.js'
import HaloTeleport from './components/HaloTeleport.js'
import Scrollbar from './components/Scrollbar.js'

history.scrollRestoration = 'manual'
let sounds = new InterfaceSounds()
sounds.setup()

settings.halo.material = MATERIALS['Orange Peach']

//Development only. Loads before modules so stored tweaks apply from the first frame
const debug = import.meta.env.DEV && new URLSearchParams(location.search).has('debug') ? new (await import('./core/Debug.js')).default(settings) : null

async function createStage() {
    let stage = new Stage(document.querySelector('canvas.webgl'), settings.stage)
    try {
        await stage.setup()
        return stage
    } catch (error) {
        console.warn('Graphics initialization failed. Using the non-3D site.', error)
        stage.destroy().catch(error => console.warn('Renderer cleanup failed', error))
        return null
    }
}

let stage = matchMedia('(prefers-reduced-motion: reduce)').matches ? null : await createStage()
if (stage) startInteractiveSite(stage)
else new FallbackSite().setup()

function startInteractiveSite(stage) {
    //Driven by the stage loop so WebGL always reads this frame's scroll
    const lenis = new Lenis(settings.scroll)
    const scrollbar = new Scrollbar(lenis)
    scrollbar.setup()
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
    const preloader = new Preloader(halo, settings.preloader)
    haloTimeline.setup()
    preloader.setup()

    //Everything the site needs before it shows
    preloader.wait(halo.loaded)
    preloader.wait(document.fonts.ready.then(() => haloTimeline.measure())) //Fonts shift the layout the halo measures

    stage.add(scroll, haloTimeline, preloader)
    const powder = new PowderLook(stage, halo, haloTimeline, settings.halo)
    powder.setup()
    powder.onHaloClick = () => sounds.playMenuNote()
    preloader.wait(powder.warmTransitions())
    debug?.setup({ stage, halo, haloTimeline, powder })

    lenis.stop()
    let introFinished

    const context = { stage, halo, haloTimeline, preloader, getScroll, settings, scroll: lenis }

    let page = new PageController(context)

    //The header lives outside the pages, so its intro mounts once
    const header = document.querySelector('.header')
    let contactLink = header.querySelector('a[href="#contact"]')
    let headerBlocks = [...header.querySelectorAll('[data-reveal]')]
    header.after(headerBlocks[1])
    let headerReveals = headerBlocks.map(block => new BlurReveal(block, settings.reveal))
    let headlineObserver
    function setupHeader(content) {
        headlineObserver?.disconnect()
        contactLink.href = content.querySelector('#contact') ? '#contact' : '/#contact'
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
            if (!content.isConnected || content !== page.content) return
            if (!headline) return toggle(true)
            headlineObserver = new IntersectionObserver(([entry]) => toggle(entry.boundingClientRect.bottom <= 0))
            headlineObserver.observe(headline)
        })
    }
    preloader.revealing.then(() => header.classList.add('header--revealing'))
    const headerMenu = new HeaderMenu(header, lenis)
    headerMenu.setup()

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
        setupHeader(to.renderer.content)
        page.setup(to.renderer.content)
    })
    router.on('NAVIGATE_END', () => {
        page.measure()
        finishPage()
    })

    function finishPage() {
        page.finish()
        lenis.start()
        if (location.hash) headerMenu.scrollTo(location.hash)
    }

    function startSite(content) {
        setupHeader(content)
        page.setup(content, true)
        introFinished = preloader.play()
        introFinished.then(() => {
            if (page.content === content) finishPage()
        })
    }

    startSite(document.querySelector('[data-page]'))
}
