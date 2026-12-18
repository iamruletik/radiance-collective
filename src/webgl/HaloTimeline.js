import { homeKeyframes, AWARDS_GAP, AWARDS_HEIGHT } from '../core/homeScroll.js'
import { MathUtils } from 'three/webgpu'
import { lensToFov } from '../core/Stage.js'

const { lerp, damp, clamp, inverseLerp, smootherstep, degToRad } = MathUtils
const TAU = Math.PI * 2
const HEADER_TRANSITION_DURATION = 1.4

//Where a box sits on screen when it is the halo's turn: page content as if unscrolled,
//inside a sticky element as it sits once stuck, inside a fixed element as it is
const screenTop = (element, box) => {
    for (let node = element; node; node = node.parentElement) {
        const { position, top } = getComputedStyle(node)
        if (position == 'fixed') return box.top
        if (position == 'sticky') return box.top - node.getBoundingClientRect().top + parseFloat(top)
    }
    return box.top + scrollY
}

//Scroll choreography of the halo. Each timeline is a list of keyframes at scroll positions in viewport heights,
//holding a pose and the full X spins done so far. The ring eases toward the playing timeline, so switching pages glides instead of jumping
//An idle swing is added on top, so the ring never stops
//A keyframe with a `section` counts its scroll from where that [data-halo-section] starts, `easing: "linear"` moves evenly instead of easing
//A pose with an `anchor` fits the ring inside the [data-halo-anchor] box of that name, as if it were an element in it, at any lens
//A pose with its own `lens` (mm) eases the camera to it, e.g. a wide lens to sit inside the ring. Without one it uses the stage lens
export default class HaloTimeline {
    constructor(halo, settings, stage, getScroll) {
        this.halo = halo
        this.settings = settings
        this.timelines = { ...settings.timelines, home: homeKeyframes }
        this.stage = stage
        this.getScroll = getScroll
        this.timeline = 'home'
        this.pose = null
        this.sections = {}
        this.keyframes = {}
        this.anchored = {}
    }

    setup() {
        let style = document.documentElement.style
        style.setProperty('--awards-gap', AWARDS_GAP * 100 + 'vh')
        style.setProperty('--awards-height', AWARDS_HEIGHT * 100 + 'vh')
        this.measure()
    }

    play(timeline, teleport = false) {
        this.headerTransition = (teleport || this.timeline !== 'header') && timeline === 'header' && this.pose
            ? { from: { ...this.pose }, elapsed: 0, duration: teleport ? .68 : HEADER_TRANSITION_DURATION }
            : null
        this.timeline = timeline
        this.teleporting = teleport
        this.previousScroll = undefined
        this.measure()
    }

    refresh() { this.measure() }

    resize() { this.measure() }

    //Rotation the timeline puts the ring at, `scroll` viewports into a section
    rotationAt(section, scroll) { return this.sample((this.sections[section] ?? 0) + scroll).rotationX }

    //First and last scroll, in viewports into a section, of the keyframes holding a pose
    range(section, pose) {
        const scrolls = Object.values(this.timelines).flat()
            .filter(keyframe => keyframe.section == section && keyframe.pose == pose)
            .map(keyframe => keyframe.scroll)
        return [Math.min(...scrolls), Math.max(...scrolls)]
    }

    //Helpers
    //Reads the page: section starts, keyframes in absolute scroll, anchored poses
    measure() {
        const { height } = this.stage
        let page = document.querySelector('[data-taxi-view]')
        let footer = page?.matches('[data-page="about"], [data-page="capabilities"]') && page.querySelector('#contact')
        let footerTop = footer ? footer.getBoundingClientRect().top + scrollY : 0
        this.footerRange = footer ? {
            start: Math.max(0, (footerTop - height) / height),
            end: Math.min(footerTop, document.documentElement.scrollHeight - height) / height
        } : null
        this.sections = Object.fromEntries([...document.querySelectorAll('[data-halo-section]')]
            .map(section => [section.dataset.haloSection, (section.getBoundingClientRect().top + scrollY) / height]))
        this.keyframes = Object.fromEntries(Object.entries(this.timelines).map(([name, keyframes]) => {
            let skippedTurns = 0
            return [name, keyframes.map(keyframe => {
                skippedTurns += keyframe.skipTurns ?? 0
                return {
                    ...keyframe,
                    skippedTurns,
                    scroll: keyframe.scroll + (this.sections[keyframe.section] ?? 0),
                    rotationX: this.settings.poses[keyframe.pose].rotationX + (keyframe.spinTurns - skippedTurns) * TAU
                }
            })]
        }))
        ;[this.rangeStart, this.rangeEnd] = this.range('clients', 'near')
        let home = this.keyframes.home
        if (this.sections.showreel != null) home[1].scroll = Math.max(.1, home[1].scroll)

        //Temporary until real content after the timeline defines the page length
        document.documentElement.style.setProperty('--halo-timeline-length', home.at(-1).scroll + 1)
        this.anchorPoses()
    }

    //Solves distance and screen offset so the ring fits inside its box, centred on it, at the stage lens
    anchorPoses() {
        const { radius, tube } = this.halo.settings
        const { camera, height: viewportHeight } = this.stage
        const halfView = Math.tan(degToRad(lensToFov(this.stage.settings.lens)) / 2)

        for (const [name, pose] of Object.entries(this.settings.poses)) {
            const element = pose.anchor && document.querySelector(`[data-halo-anchor="${pose.anchor}"]`)
            const box = element?.getBoundingClientRect()
            if (!box?.height || !box.width) continue

            const ringWidth = 2 * (radius + tube)
            const ringHeight = ringWidth * Math.abs(Math.sin(pose.rotationX)) + 2 * tube * Math.abs(Math.cos(pose.rotationX)) //Tilted torus seen from above
            const anchorScale = pose.anchorScale ?? 1
            const distance = Math.max(ringWidth / (box.width * anchorScale), ringHeight / (box.height * anchorScale)) * viewportHeight / (2 * halfView)
            const centerY = name === 'logo' ? -1 - 2 * box.width / viewportHeight : (screenTop(element, box) + box.height / 2) / viewportHeight * 2 - 1 //-1 top, 1 bottom of the screen

            this.anchored[name] = {
                rotationX: pose.rotationX,
                positionY: camera.position.y - distance,
                positionZ: centerY * distance * halfView //Screen down is +Z with the camera's up set to -Z
            }
        }
    }

    sample(scroll) {
        const { poses } = this.settings
        const keyframes = this.keyframes[this.timeline]
        const index = Math.max(keyframes.findLastIndex(keyframe => keyframe.scroll <= scroll), 0)
        const from = keyframes[index], to = keyframes[index + 1] ?? from
        const progress = to.easing == 'linear' ? clamp(inverseLerp(from.scroll, to.scroll, scroll), 0, 1) : smootherstep(scroll, from.scroll, to.scroll)
        const start = this.anchored[from.pose] ?? poses[from.pose], end = this.anchored[to.pose] ?? poses[to.pose]
        const fovOf = name => lensToFov(poses[name].lens ?? this.stage.settings.lens)

        return {
            rotationX: lerp(from.rotationX, to.rotationX, progress),
            positionY: lerp(start.positionY, end.positionY, progress),
            positionZ: lerp(start.positionZ, end.positionZ, progress),
            fov: lerp(fovOf(from.pose), fovOf(to.pose), progress)
        }
    }

    //Animation
    update(delta, elapsed) {
        const { smoothing, idleAmplitude, idlePeriod } = this.settings
        const { camera } = this.stage
        const scroll = this.getScroll()
        let keyframes = this.keyframes[this.timeline]
        let target = this.sample(scroll)
        if (this.timeline === 'home' && this.sections.showreel != null) {
            // Keep the scale keys independent of the flip at the moving lower rim.
            let reelScroll = scroll - this.sections.showreel
            let rest = this.anchored.rest
            let halfView = Math.tan(degToRad(target.fov / 2))
            let center = .5 + rest.positionZ / (2 * (camera.position.y - rest.positionY) * halfView)
            let crossing = clamp(1 - center, .18, .72)
            if (reelScroll >= -.18 && scroll < this.sections.clients) {
                let scaleProgress = smootherstep(reelScroll, .7, 1)
                let flip = reelScroll < crossing
                    ? .5 * clamp(inverseLerp(-.18, crossing, reelScroll), 0, 1) ** 2
                    : .5 + .5 * (1 - (1 - clamp(inverseLerp(crossing, 1, reelScroll), 0, 1)) ** 2)
                target.rotationX = lerp(rest.rotationX, this.anchored.clients.rotationX, scaleProgress) + TAU * (1 + flip)
            }
        }
        let footerPose = this.anchored.aboutPreloader
        if (this.timeline === 'header' && !this.headerTransition && !this.teleporting && this.footerRange && footerPose && this.footerRange.end > this.footerRange.start) {
            let progress = smootherstep(scroll, this.footerRange.start, this.footerRange.end)
            target.positionY = lerp(target.positionY, footerPose.positionY, progress)
            target.positionZ = lerp(target.positionZ, footerPose.positionZ, progress)
            target.rotationX = lerp(target.rotationX, footerPose.rotationX + keyframes[0].rotationX - this.settings.poses.logo.rotationX, progress)
        }

        let suspended = this.timeline === 'header' && !this.headerTransition
            && (!this.footerRange || scroll <= this.footerRange.start)
            && this.pose && Math.abs(this.pose.positionZ - target.positionZ) < .05
        this.stage.suspendRendering = !!suspended
        this.halo.mesh.visible = !suspended
        if (suspended) return
        if (this.flipPose) {
            let { depth, rotationX, blend } = this.flipPose
            let rest = this.anchored.rest
            this.halo.mesh.rotation.x = rotationX
            this.halo.mesh.position.set(0, camera.position.y - depth, blend * depth * rest.positionZ / (camera.position.y - rest.positionY))
            return
        }
        this.pose ??= target
        if (this.headerTransition) {
            let transition = this.headerTransition
            transition.elapsed += delta
            let progress = smootherstep(transition.elapsed, 0, transition.duration)
            let fromDistance = camera.position.y - transition.from.positionY
            let targetDistance = camera.position.y - target.positionY
            let distance = 1 / lerp(1 / fromDistance, 1 / targetDistance, progress)
            this.pose.positionY = camera.position.y - distance
            this.pose.positionZ = lerp(transition.from.positionZ / fromDistance, target.positionZ / targetDistance, progress) * distance
            this.pose.rotationX = lerp(transition.from.rotationX, target.rotationX, progress)
            this.pose.fov = lerp(transition.from.fov, target.fov, progress)
            if (progress === 1) this.headerTransition = null
        } else {
            for (const key in target) this.pose[key] = damp(this.pose[key], target[key], smoothing, delta)
        }

        // Reindex the torus at the closed opening so the slider mounts on its original side.
        let reindex = keyframes.findLast(keyframe => keyframe.skipTurns && this.pose.rotationX >= keyframe.rotationX)
        let skippedTurns = reindex?.skippedTurns ?? keyframes[0].skippedTurns
        let slider = this.timeline === 'home' && scroll >= this.sections.clients + this.rangeStart && scroll <= this.sections.clients + this.rangeEnd
        this.halo.mesh.rotation.x = this.pose.rotationX + skippedTurns * TAU
            + Math.sin(elapsed * Math.PI / idlePeriod) * idleAmplitude * (slider ? 1 : 2)
        this.halo.mesh.position.set(0, this.pose.positionY, this.pose.positionZ)

        if (Math.abs(camera.fov - this.pose.fov) < 1e-4) return
        camera.fov = this.pose.fov
        camera.updateProjectionMatrix()
    }

    destroy() {
        let style = document.documentElement.style
        style.removeProperty('--halo-timeline-length')
        style.removeProperty('--awards-gap')
        style.removeProperty('--awards-height')
    }
}
