import { Vector3, MathUtils } from 'three/webgpu'

const HOLD_DURATION = 3000
const HOLD_START = 350
const FIRST_INTERVAL = 500
const LAST_INTERVAL = 75
const PRESS_SCALE = .86
const RIM_POINTS = 48
const TUBE_POINTS = 12

export default class HaloTeleport {
    constructor({ stage, halo, haloTimeline, scroll }, powder, sounds, router) {
        Object.assign(this, { stage, halo, haloTimeline, scroll, powder, sounds, router })
        this.point = new Vector3()
        this.cursor = document.createElement('div')
        this.cursor.className = 'site-cursor'
        this.hint = document.createElement('div')
        this.hint.className = 'halo-hint'
        this.hint.innerHTML = '<span>(</span><span>)<small>Hold to teleport</small></span>'
        this.hint.hidden = true
        this.hint.setAttribute('aria-hidden', 'true')
        this.materialButton = document.createElement('button')
        this.materialButton.type = 'button'
        this.materialButton.className = 'keyboard-action halo-material'
        this.materialButton.textContent = 'Change Halo material'
        this.link = document.createElement('a')
        this.link.href = '/visual-experiments/'
        this.link.dataset.transition = 'menu'
        this.link.dataset.teleport = ''
        this.events = new AbortController()
    }

    setup() {
        document.body.append(this.cursor, this.hint)
        let { signal } = this.events
        document.querySelector('.header').append(this.materialButton)
        this.materialButton.addEventListener('click', () => this.powder.cycleMaterial(), { signal })
        addEventListener('pointermove', this.move, { signal, passive: true })
        addEventListener('pointerdown', this.start, { signal })
        for (let type of ['pointerup', 'pointercancel', 'scroll']) addEventListener(type, this.cancel, { signal })
        addEventListener('blur', this.leave, { signal })
        document.documentElement.addEventListener('pointerleave', this.leave, { signal })
        this.stage.add(this)
    }

    move = event => {
        if (event.pointerType !== 'mouse' && !this.holding) return
        this.pointer = event
        if (event.pointerType === 'mouse') {
            this.cursor.style.transform = 'translate3d(' + (event.clientX - 2) + 'px,' + event.clientY + 'px,0)'
            if (!document.documentElement.hasAttribute('data-cursor')) document.documentElement.setAttribute('data-cursor', '')
        }
        if (this.holding && Math.hypot(event.clientX - this.origin.clientX, event.clientY - this.origin.clientY) > 36) this.cancel()
    }

    leave = () => {
        this.cancel()
        this.pointer = null
        document.documentElement.removeAttribute('data-cursor')
    }

    available() {
        return !this.busy && !this.scroll.isStopped && !this.stage.suspendRendering &&
            !this.haloTimeline.flipPose && this.halo.reveal.progress.value >= .999 && this.halo.sliderSweep.value >= .999
    }

    start = event => {
        if (this.busy || !event.isPrimary || event.button !== 0) return
        this.powder.blockClick = false
        if (!this.available() || !this.powder.hitHalo(event)) return
        this.sounds.unlockHover()
        this.origin = this.pointer = event
        this.holding = true
        this.started = performance.now()
        this.nextNote = HOLD_START
    }

    cancel = () => {
        if (!this.holding) return
        this.holding = false
        if (performance.now() - this.started > HOLD_START) this.powder.blockClick = true
        if (this.pointer?.pointerType !== 'mouse') this.pointer = null
        this.hint.style.removeProperty('--push')
    }

    async teleport() {
        this.cancel()
        this.busy = true
        this.hint.hidden = true
        this.sounds.playNote(true)
        this.haloTimeline.play('header', true)
        try {
            await this.router.navigateTo(this.link.href, 'menu', this.link)
        } catch (error) {
            console.warn('Teleport navigation failed', error)
            location.assign(this.link.href)
        } finally {
            this.busy = false
        }
    }

    update(delta) {
        if (!this.available()) {
            this.cancel()
            this.hint.hidden = true
            if (this.pressed) this.halo.mesh.scale.setScalar(1)
            this.pressed = false
            return
        }
        if (this.holding || this.pressed) {
            let elapsed = performance.now() - this.started
            let progress = Math.min(1, elapsed / HOLD_DURATION)
            let scale = this.holding ? MathUtils.lerp(1, PRESS_SCALE, progress) : MathUtils.damp(this.halo.mesh.scale.x, 1, 12, delta)
            this.pressed = scale < .9999
            this.halo.mesh.scale.setScalar(this.pressed ? scale : 1)
            if (this.holding) {
                this.hint.style.setProperty('--push', progress * 6 + 'rem')
                if (progress >= 1) return this.teleport()
                if (elapsed >= this.nextNote) {
                    this.sounds.playNote()
                    this.nextNote = elapsed + MathUtils.lerp(FIRST_INTERVAL, LAST_INTERVAL, progress)
                }
            }
        }
        let pointer = this.pointer
        if (!pointer || (!this.holding && !this.powder.hitHalo({
            clientX: pointer.clientX, clientY: pointer.clientY,
            target: document.elementFromPoint(pointer.clientX, pointer.clientY)
        }, true))) {
            this.hint.hidden = true
            return
        }
        this.positionHint()
    }

    positionHint() {
        let { radius, tube } = this.halo.settings
        let left = Infinity, right = -Infinity, top = -Infinity, bottom = Infinity
        this.halo.mesh.updateWorldMatrix(true, false)
        for (let ring = 0; ring < RIM_POINTS; ring++) {
            let angle = ring * Math.PI * 2 / RIM_POINTS
            for (let slice = 0; slice < TUBE_POINTS; slice++) {
                let around = slice * Math.PI * 2 / TUBE_POINTS
                let distance = radius + tube * Math.cos(around)
                let point = this.point.set(distance * Math.cos(angle), distance * Math.sin(angle), tube * Math.sin(around))
                    .applyMatrix4(this.halo.mesh.matrixWorld).project(this.stage.camera)
                left = Math.min(left, point.x)
                right = Math.max(right, point.x)
                top = Math.max(top, point.y)
                bottom = Math.min(bottom, point.y)
            }
        }
        this.hint.hidden = false
        this.hint.style.left = (left + 1) * 50 + 'vw'
        this.hint.style.right = (1 - right) * 50 + 'vw'
        this.hint.style.top = (1 - (top + bottom) / 2) * 50 + 'vh'
    }

    destroy() {
        this.leave()
        this.events.abort()
        this.stage.remove(this)
        this.materialButton.remove()
        this.cursor.remove()
        this.hint.remove()
    }
}
