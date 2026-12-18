const FRAMES_PER_MILLISECOND = 60 / 1000
const BUTTON_WIDTH = 39
const DEGREES_TO_RADIANS = Math.PI / 180

//Oval and Icon Keyframes
const SHAPE_KEYFRAMES = [
    [81, 187.5, 32.5, 18.5, 18.5, 0, 0],
    [82, 187.4, 32.5, 18.7, 18.9, -0.08, -0.1],
    [83, 187.3, 32.6, 19.1, 19.9, -0.24, -0.4],
    [84, 187.12, 32.73, 19.4, 21.58, -0.46, -0.6],
    [86, 186.33, 33.28, 20.47, 27.32, -1.7, -2.2],
    [88, 184.92, 34.26, 23.05, 35.75, -3.75, -5.5],
    [90, 182.53, 35.88, 27.36, 46.04, -6.82, -10.2],
    [92, 178.78, 38.43, 33.99, 57.06, -11.64, -18.0],
    [94, 173.33, 42.09, 42.1, 68.24, -18.74, -29.5],
    [96, 166.96, 46.37, 49.85, 78.94, -29.37, -44.0],
    [98, 161.07, 50.52, 56.41, 88.66, -45.22, -57.8],
    [100, 156.16, 53.87, 61.73, 97.76, -64.99, -69.4],
    [102, 152.22, 56.6, 66.1, 106.2, -83.31, -78.3],
    [104, 149.28, 58.64, 69.99, 114.15, -98.07, -86.7],
    [106, 146.14, 60.67, 73.19, 120.67, -109.48, -92.5],
    [108, 143.7, 62.33, 75.96, 126.87, -118.63, -98.3],
    [110, 141.81, 63.57, 78.39, 132.84, -126.17, -103.2],
    [112, 139.91, 64.8, 80.54, 137.97, -132.55, -107.1],
    [114, 138.17, 66.04, 82.43, 142.5, -137.96, -110.6],
    [116, 136.75, 67.01, 84.11, 146.72, -142.57, -113.6],
    [118, 135.47, 67.91, 85.63, 150.58, -146.61, -116.7],
    [120, 134.39, 68.59, 86.97, 154.29, -150.17, -119.0],
    [123, 132.95, 69.56, 88.73, 159.09, -154.68, -122.2],
    [126, 131.74, 70.35, 90.22, 163.27, -158.41, -124.9],
    [129, 130.64, 71.23, 91.47, 166.61, -161.5, -127.1],
    [132, 129.8, 71.77, 92.52, 169.67, -164.04, -128.9],
    [136, 128.88, 72.4, 93.65, 172.95, -166.74, -130.8],
    [140, 128.19, 72.88, 94.52, 175.49, -168.75, -132.4],
    [145, 127.58, 73.33, 95.27, 177.69, -170.48, -133.8],
    [150, 127.25, 73.5, 95.71, 179.1, -171.47, -134.4],
    [156, 127.12, 73.56, 95.88, 179.67, -171.85, -135],
]

//Link Slide Keyframes
const LINK_KEYFRAMES = [
    [[81, -18], [92, -16], [98, -9], [104, -5], [111, -3], [121, -1.5], [137, -.5], [156, 0]],
    [[81, -22], [100, -18], [104, -14], [108, -9], [115, -5], [125, -2.5], [137, -1], [156, 0]],
    [[81, -24], [108, -18], [111, -15], [114, -11], [120, -6], [126, -4], [140, -1], [156, 0]],
    [[81, -27], [115, -21], [117, -15], [123, -9], [129, -5], [137, -2], [146, -1], [156, 0]],
]

const CLOSED_FRAME = SHAPE_KEYFRAMES[0][0]
const OPEN_FRAME = SHAPE_KEYFRAMES.at(-1)[0]

function sampleKeyframes(keyframes, frame) {
    let nextIndex = keyframes.findIndex(([time]) => time >= frame)
    if (nextIndex === 0) return keyframes[0].slice(1)
    if (nextIndex < 0) return keyframes.at(-1).slice(1)

    let [startFrame, ...startValues] = keyframes[nextIndex - 1]
    let [endFrame, ...endValues] = keyframes[nextIndex]
    let progress = (frame - startFrame) / (endFrame - startFrame)
    return startValues.map((value, index) => value + (endValues[index] - value) * progress)
}

export default class HeaderMenu {
    constructor(header, scroll) {
        this.button = header.querySelector('.header__menu')
        this.panel = header.querySelector('.header__menu-panel')
        this.ellipse = this.panel.querySelector('.header__menu-shape ellipse')
        this.links = [...this.panel.querySelectorAll('a')]
        this.scroll = scroll
        this.reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
        this.open = false
        this.frame = CLOSED_FRAME
        this.animationFrame = 0
        this.previousTime = 0
        this.scale = 1
        this.resizeObserver = new ResizeObserver(this.resize)
    }

    setup() {
        this.button.addEventListener('click', this.toggle)
        this.panel.addEventListener('click', this.followLink)
        document.addEventListener('pointerdown', this.closeOutside)
        document.addEventListener('focusin', this.closeOutside)
        document.addEventListener('keydown', this.closeOnEscape)
        this.reducedMotion.addEventListener('change', this.updateMotionPreference)
        this.resizeObserver.observe(this.button)
    }

    setOpen(open) {
        if (this.open === open) return
        this.open = open
        if (open) {
            for (let link of this.links) {
                let destination = new URL(link.href)
                if (destination.pathname === location.pathname && destination.hash === location.hash) {
                    link.setAttribute('aria-current', destination.hash ? 'location' : 'page')
                } else link.removeAttribute('aria-current')
            }
        }
        if (open) {
            this.resize()
            this.draw()
            this.panel.hidden = false
            this.button.setAttribute('data-menu-visible', '')
        }
        if (!open && this.panel.contains(document.activeElement)) this.button.focus({ preventScroll: true })
        this.panel.inert = !open
        this.button.setAttribute('aria-expanded', String(open))
        this.button.setAttribute('aria-label', open ? 'Close menu' : 'Open menu')

        if (this.reducedMotion.matches) {
            this.finishAnimation()
        } else if (!this.animationFrame) {
            this.previousTime = performance.now()
            this.animationFrame = requestAnimationFrame(this.advanceAnimation)
        }
    }

    resize = () => {
        let width = this.button.getBoundingClientRect().width
        if (!width) return
        this.scale = width / BUTTON_WIDTH
        if (!this.panel.hidden) this.draw()
    }

    draw() {
        let [centerX, centerY, radiusX, radiusY, ellipseAngle, iconAngle] = sampleKeyframes(SHAPE_KEYFRAMES, this.frame)
        this.ellipse.setAttribute('transform',
            `translate(${centerX} ${centerY}) rotate(${ellipseAngle}) scale(${radiusX} ${radiusY})`)
        let angle = ellipseAngle * DEGREES_TO_RADIANS
        let horizontalRadius = radiusX * this.scale
        let verticalRadius = radiusY * this.scale
        let horizontalOffset = Math.cos(angle) * horizontalRadius
        let verticalOffset = Math.sin(angle) * horizontalRadius
        let centerLeft = centerX * this.scale
        let centerTop = centerY * this.scale
        let start = `${centerLeft + horizontalOffset} ${centerTop + verticalOffset}`
        let end = `${centerLeft - horizontalOffset} ${centerTop - verticalOffset}`
        let arc = `A ${horizontalRadius} ${verticalRadius} ${ellipseAngle} 0 1`
        this.panel.style.setProperty('--header-menu-clip', `path("M ${start} ${arc} ${end} ${arc} ${start} Z")`)
        this.button.style.setProperty('--header-menu-angle', `${iconAngle}deg`)
        this.links.forEach((link, index) => {
            let keyframes = LINK_KEYFRAMES[index]
            if (keyframes) link.style.setProperty('--header-menu-offset', sampleKeyframes(keyframes, this.frame)[0])
        })
    }

    finishAnimation() {
        cancelAnimationFrame(this.animationFrame)
        this.animationFrame = 0
        this.frame = this.open ? OPEN_FRAME : CLOSED_FRAME
        this.draw()
        if (this.open) return
        this.panel.hidden = true
        this.button.removeAttribute('data-menu-visible')
    }

    advanceAnimation = time => {
        let elapsedFrames = (time - this.previousTime) * FRAMES_PER_MILLISECOND
        this.previousTime = time
        this.frame = this.open
            ? Math.min(OPEN_FRAME, this.frame + elapsedFrames)
            : Math.max(CLOSED_FRAME, this.frame - elapsedFrames)

        if (this.frame === (this.open ? OPEN_FRAME : CLOSED_FRAME)) {
            this.finishAnimation()
            return
        }
        this.draw()
        this.animationFrame = requestAnimationFrame(this.advanceAnimation)
    }

    updateMotionPreference = () => {
        if (this.reducedMotion.matches && this.animationFrame) this.finishAnimation()
    }

    toggle = () => this.setOpen(!this.open)

    closeOutside = event => {
        if (this.open && !this.panel.contains(event.target) && !this.button.contains(event.target)) this.setOpen(false)
    }

    closeOnEscape = event => {
        if (event.key !== 'Escape' || !this.open) return
        this.setOpen(false)
        this.button.focus()
    }

    scrollTo(hash) {
        let destination = hash ? document.getElementById(hash.slice(1)) : null
        if (hash && !destination) return
        this.scroll.scrollTo(destination ?? 0, { immediate: true })
        destination?.focus({ preventScroll: true })
    }

    followLink = event => {
        let link = event.target.closest('a')
        if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
        this.setOpen(false)
        let destination = new URL(link.href)
        if (destination.pathname !== location.pathname) return
        event.preventDefault()
        if (location.hash !== destination.hash) history.pushState(history.state, '', destination)
        this.scrollTo(destination.hash)
    }

    destroy() {
        this.button.removeEventListener('click', this.toggle)
        this.panel.removeEventListener('click', this.followLink)
        document.removeEventListener('pointerdown', this.closeOutside)
        document.removeEventListener('focusin', this.closeOutside)
        document.removeEventListener('keydown', this.closeOnEscape)
        this.reducedMotion.removeEventListener('change', this.updateMotionPreference)
        this.resizeObserver.disconnect()
        this.open = false
        this.finishAnimation()
        this.panel.inert = true
        this.button.setAttribute('aria-expanded', 'false')
        this.button.setAttribute('aria-label', 'Open menu')
    }
}
