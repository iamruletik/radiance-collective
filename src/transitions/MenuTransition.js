import { Transition } from '@unseenco/taxi'

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg'
const TRANSITION_DURATION = 700
const TRANSITION_EASING = 'cubic-bezier(.65, 0, .35, 1)'
const COVER_SCALE = Math.SQRT2 * 1.05 * 1.25
const EXIT_SCALE = 0.001

export default class MenuTransition extends Transition {
    static overlay = null
    static ellipse = null
    static initialTransform = null

    static prepare(menuEllipse, trigger) {
        this.returning = trigger?.pathname === '/'
        let matrix = menuEllipse?.getScreenCTM()
        if (!matrix || trigger?.dataset?.teleport !== undefined) {
            let bounds = document.querySelector('.header__menu').getBoundingClientRect()
            matrix = { a: bounds.width / 2, b: 0, c: 0, d: bounds.height / 2, e: bounds.left + bounds.width / 2, f: bounds.top + bounds.height / 2 }
        }
        if (!matrix) return

        this.overlay?.remove()
        this.overlay = document.createElementNS(SVG_NAMESPACE, 'svg')
        this.ellipse = document.createElementNS(SVG_NAMESPACE, 'ellipse')
        this.initialTransform = `matrix(${matrix.a}, ${matrix.b}, ${matrix.c}, ${matrix.d}, ${matrix.e}, ${matrix.f})`
        this.overlay.setAttribute('aria-hidden', 'true')
        this.overlay.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:99999;pointer-events:all;overflow:hidden'
        this.ellipse.setAttribute('rx', '1')
        this.ellipse.setAttribute('ry', '1')
        this.ellipse.style.transformOrigin = '0 0'
        this.ellipse.style.transform = this.initialTransform
        this.overlay.append(this.ellipse)
        document.body.append(this.overlay)
    }

    onLeave({ done }) {
        let ellipse = MenuTransition.ellipse
        if (!ellipse) return done()

        let width = window.innerWidth
        let height = window.innerHeight
        this.coverTransform = `matrix(${width * COVER_SCALE}, 0, 0, ${height * COVER_SCALE}, 0, ${height})`
        this.animate(ellipse, MenuTransition.initialTransform, this.coverTransform).then(done, done)
    }

    onEnter({ done }) {
        let ellipse = MenuTransition.ellipse
        if (!ellipse || !this.coverTransform) return done()

        let endTransform = `matrix(${EXIT_SCALE}, 0, 0, ${EXIT_SCALE}, 0, ${window.innerHeight})`
        this.animate(ellipse, this.coverTransform, endTransform).then(() => {
            MenuTransition.overlay?.remove()
            MenuTransition.overlay = null
            MenuTransition.ellipse = null
            done()
        }, () => {
            MenuTransition.overlay?.remove()
            MenuTransition.overlay = null
            MenuTransition.ellipse = null
            done()
        })
    }

    animate(ellipse, from, to) {
        let duration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : MenuTransition.returning ? 1050 : TRANSITION_DURATION
        return ellipse.animate([{ transform: from }, { transform: to }], {
            duration,
            easing: TRANSITION_EASING,
            fill: 'forwards',
        }).finished
    }
}
