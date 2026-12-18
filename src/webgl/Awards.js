import BlurReveal from '../components/BlurReveal.js'
import {
    LoadingManager, AmbientLight, CanvasTexture, CatmullRomCurve3, CubicBezierCurve3, DirectionalLight, DoubleSide, Float32BufferAttribute, Group, InstancedMesh, MathUtils, Matrix4, Mesh, MeshBasicNodeMaterial,
    MeshStandardMaterial, MeshStandardNodeMaterial, PlaneGeometry, SphereGeometry, SRGBColorSpace, TextureLoader, TubeGeometry, Vector3
} from 'three/webgpu'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { attribute, materialOpacity, positionLocal, screenUV, sin, smoothstep, uniform, uv } from 'three/tsl'
import { easeReveal } from '../core/revealEase.js'
import leafUrl from '/assets/images/leaf-texture-01.png'

import leafNormalUrl from '/assets/images/leaf-texture-01-normal.png'

const ORIGINAL_DRUM_SCALE = 1.2
const DRUM_SCALE = ORIGINAL_DRUM_SCALE * 1.25
const DRUM_EDGE_FADE = 0.28
const LAUREL_HEIGHT_SCALE = 1.15
const LAUREL_INSET = 20
const LAUREL_SCALE = 1.12
const PATH_SCALE = 0.079
const LAUREL_DROP = 3.4
const LAUREL_DEPTH = 26
const LAUREL_FIT_PASSES = 4
const LAUREL_FIT_INTERVAL = 1 / 20
const LAUREL_FIT_RESPONSE = 24
const POINTER_BEND = 0.055
const POINTER_RESPONSE = 9
const POINTER_BRANCH_SHARE = 0.12
const BRANCH_SWAY = 0.009
const SHADOW_WIDTH = 68
const SHADOW_SOFTNESS = 3
const LEAF_COUNT = 14
const BUD_SITES = new Set([4, 8, 12])
const ATTACHMENT_COUNT = LEAF_COUNT + BUD_SITES.size
const LEAF_SIZE_SCALE = 1.4375
const TWIG_LENGTH_SCALE = 0.62
const LEAF_CURVE_FOLLOW = 0.55
const LEAF_MAX_NUDGE = 0.15
const LEAF_ANGLE_STEP = 0.02
const LEAF_REST_SEARCH = 1.04
const STEM_CLEARANCE_SAMPLES = 192
const STEM_CLEARANCE_MARGIN = 0.025
const LEAF_OUTLINE_SEGMENTS = 40
const LAUREL_SEED = 7823
const STEM_INTERVALS = 15
const STEM_WANDER = 0.38
const FONT_SIZE = 6.4
const ROW_PITCH = 7.1
const REPEATS = 2
const TEXT_DENSITY = 24
const INTRO_REVEAL_START = 0
const INTRO_ROLL_START = 0.62
const INTRO_ROLL_END = 1.52
const INTRO_ROLL_ANGLE = 1.7
const INTRO_EASE_DISTANCE = 0.16
const INTRO_AWARD_FADE_END = 0.14
const INTRO_TITLE_FADE_START = 0.68
const TITLE_REVEAL_OVERTRAVEL = 0.18
const TITLE_REVEAL_FEATHER = 0.018
const TITLE_REVEAL_TILT = 0.11
const TITLE_REVEAL_LOBES = [
    { count: 5, amplitude: 0.047, travel: -3.1 },
    { count: 9, amplitude: 0.022, travel: 4.3 }
]
const INTRO_TITLE_BLEED = 8
const INTRO_TEXTURE_DENSITY = 4
const DRUM_DEPTH = .78
const MAIN_SCALE = .7
const INTRO_TITLE_SEGMENTS = 40
const INTRO_LAUREL_SCALE = 0.45
const INTRO_LAUREL_LIFT = 5
const SETTLED_LAUREL_LIFT = 2.5
const INTRO_LAUREL_ROTATION = Math.PI / 6
const AWARDS_SCROLL_END = 2.98
const LIST_EASE_DISTANCE = 0.24
const AWARDS_SCROLL_RESPONSE = 9
const AWARDS_SCROLL_SETTLE_DISTANCE = 0.00001
const INTRO_MAX_SCROLL_SPEED = 0.8
const LIST_MAX_SCROLL_SPEED = 1.6
const INTRO_ANGULAR_SPEED = INTRO_ROLL_ANGLE / (INTRO_ROLL_END - INTRO_ROLL_START - INTRO_EASE_DISTANCE / 2)
const LIST_SCROLL_DISTANCE = AWARDS_SCROLL_END - INTRO_ROLL_END
const LIST_SPEED_INCREASE = (2 * Math.PI - INTRO_ANGULAR_SPEED * LIST_SCROLL_DISTANCE) / (LIST_SCROLL_DISTANCE - LIST_EASE_DISTANCE / 2)
const COMPOSITION_WIDTH = 132
const SCENE_DEPTH = 4000
const STEM_BASE_RADIUS = 0.46
const STEM_TIP_RADIUS = 0.08
const LAUREL_STEM_END = 0.74
const LAUREL_TWIG_SPAN = 0.036
const LAUREL_UNFOLD_SPAN = 0.2
const LAUREL_TIP_TAPER = 0.024
const LAUREL_HIDDEN_SCALE = 0.0001
const BRANCH_UNFOLD_SWAY = 0.12
const BRANCH_UNFOLD_RESPONSE = 7
const LAUREL_IDLE_MOTION_START = 0.86

let easedTravel = (distance, easeDistance) => distance < easeDistance
    ? distance ** 2 / (2 * easeDistance) : distance - easeDistance / 2
let unfoldPhase = (part, reveal) => MathUtils.clamp((reveal - part.userData.unfoldStart) / LAUREL_UNFOLD_SPAN, 0, 1)

export default class Awards {
    constructor(element, { stage, haloTimeline, getScroll, settings, preloader }) {
        this.element = element
        this.stage = stage
        this.timeline = haloTimeline
        this.getScroll = getScroll
        this.title = element.querySelector('.awards__title')
        this.preloader = preloader
        this.captions = settings ? [...element.querySelectorAll('.awards__caption')].map(block => new BlurReveal(block, settings.reveal)) : []
        this.captionIndex = -1
        this.titleReveal = uniform(0)
        this.drumRows = []
        this.reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
        this.group = new Group()
        this.drum = new Group()
        this.drum.scale.setScalar(DRUM_SCALE)
        this.drumFrame = new Group()
        this.drumFrame.add(this.drum)
        this.group.add(this.drumFrame)
        this.group.visible = false
        this.leaves = []
        this.laurelFitCountdown = 0
        this.laurelExit = uniform(-LAUREL_TIP_TAPER)
        this.laurelReveal = uniform(this.reducedMotion ? 1 : 0)
        this.partGrowthScale = new Vector3()
        this.pointerBendX = 0
        this.pointerBendY = 0
        this.textures = []
        this.velocity = 0
        this.drumFadeCenter = uniform(0.5)
        this.drumFadeHalfHeight = uniform(0.5)
        this.drumOpacity = uniform(0)
        this.branchMatrix = new Matrix4()
        this.partMatrix = new Matrix4()
        this.instanceMatrix = new Matrix4()
    }

    setup() {
        this.stage.scene.add(this.group)
        this.stage.add(this)
        this.resize()
        let leavesReady = new Promise(resolve => this.buildLaurels(new LoadingManager(resolve)))
        this.captions.forEach(animation => animation.setup())
        let ready = Promise.allSettled([
            leavesReady,
            document.fonts.load('500 64px "RT Obligat Radiance"'),
            document.fonts.load('200 120px "Editorial New"')
        ]).then(() => {
            if (this.destroyed) return
            this.buildDrum()
            this.drum.rotation.x = this.firstAwardAngle + INTRO_ROLL_ANGLE
            if (!this.reducedMotion) this.prepareIntroTitle()
            this.group.position.copy(this.stage.camera.position)
            this.group.quaternion.copy(this.stage.camera.quaternion)
            this.group.translateZ(-SCENE_DEPTH)
            this.group.visible = true
            this.resizeShadow(this.group.scale.x)
            let compiled = this.stage.renderer.compileAsync(this.stage.scene, this.stage.camera).catch(error => console.warn('Awards shader preparation failed', error))
            if (this.introTitle) this.introTitle.visible = false
            this.group.visible = false
            return compiled
        })
        this.preloader.wait(ready)
    }

    async setupLaurelPreview(loadingManager) {
        this.stage.scene.add(this.group)
        this.laurelReveal.value = 1
        this.buildLaurels(loadingManager)
        await document.fonts.load('500 64px "RT Obligat Radiance"')
        this.buildDrum(true)
    }

    resizeLaurelPreview() {
        this.resize()
        this.positionStage()
        let scale = this.group.scale.x
        this.resizeShadow(scale)
        let drumBounds = this.verticalDrumBounds(0, scale)
        for (let foliage of this.leaves) {
            this.positionLaurel(foliage, scale)
            this.fitLaurelHeight(foliage, drumBounds, 0, scale)
            foliage.blades.forEach((leaf, index) => foliage.batch.setMatrixAt(index, leaf.matrix))
            foliage.batch.instanceMatrix.needsUpdate = true
        }
        this.group.visible = true
    }

    resize() {
        let rootRem = parseFloat(getComputedStyle(document.documentElement).fontSize)
        this.pixelScale = Math.min(rootRem, this.stage.canvas.clientWidth / COMPOSITION_WIDTH, this.stage.height / 48)
        this.titleGeometryDirty = true
        this.laurelFitCountdown = 0
    }

    buildDrum(measureOnly = false) {
        let labels = [...this.element.querySelectorAll('li')]
        let step = 2 * Math.PI / (labels.length * REPEATS)
        this.firstAwardAngle = 3 * step
        this.exitAngle = Math.PI + step
        let radius = ROW_PITCH / step
        this.drumRadius = radius
        this.drumTextHalfWidth = 0
        let distanceToEdge = this.drumFadeHalfHeight.sub(screenUV.y.sub(this.drumFadeCenter).abs())
            .div(this.drumFadeHalfHeight.max(0.0001))
        let fade = smoothstep(0, DRUM_EDGE_FADE, distanceToEdge)
        let ink = getComputedStyle(this.element).color
        labels.forEach((label, index) => {
            let canvas = document.createElement('canvas')
            canvas.width = 1536
            canvas.height = Math.ceil(ROW_PITCH * TEXT_DENSITY)
            let context = canvas.getContext('2d')
            context.font = '500 ' + FONT_SIZE * TEXT_DENSITY + 'px "RT Obligat Radiance", sans-serif'
            this.drumTextHalfWidth = Math.max(this.drumTextHalfWidth, context.measureText(label.textContent).width / (2 * TEXT_DENSITY))
            if (measureOnly) return
            context.textAlign = 'center'
            context.textBaseline = 'middle'
            context.fillStyle = ink
            context.fillText(label.textContent, canvas.width / 2, canvas.height / 2)
            let texture = new CanvasTexture(canvas)
            texture.colorSpace = SRGBColorSpace
            // Preserve horizontal stroke detail as the drum compresses each row vertically.
            texture.anisotropy = this.stage.renderer.getMaxAnisotropy()
            this.stage.renderer.initTexture(texture)
            this.textures.push(texture)
            let material = new MeshBasicNodeMaterial({ map: texture, transparent: true, depthWrite: false })
            material.opacityNode = materialOpacity.mul(fade).mul(this.drumOpacity)
            let geometry = new PlaneGeometry(canvas.width / TEXT_DENSITY, ROW_PITCH, 1, 12)
            let positions = geometry.attributes.position
            for (let vertex = 0; vertex < positions.count; vertex++) {
                let angle = positions.getY(vertex) / radius
                positions.setY(vertex, radius * Math.sin(angle))
                positions.setZ(vertex, radius * Math.cos(angle))
            }
            geometry.computeBoundingSphere()
            for (let repeat = 0; repeat < REPEATS; repeat++) {
                let row = new Mesh(geometry, material)
                row.rotation.x = (index + repeat * labels.length - 3) * step
                this.drum.add(row)
                let angle = (index + repeat * labels.length) * step
                let lastPass = angle <= Math.PI / 2 ? angle + 2 * Math.PI : angle
                this.drumRows.push({ row, repeated: repeat > 0, hideAt: lastPass + Math.PI })
            }
        })
    }

    buildLaurels(loadingManager) {
        let loader = new TextureLoader(loadingManager)
        let blade = new PlaneGeometry(0, 0, 6, LEAF_OUTLINE_SEGMENTS)
        let texture = loader.load(leafUrl, loaded => {
            if (this.destroyed) return
            this.shapeLeaf(blade, loaded.image)
            this.limitLeafNudges()
            this.laurelFitCountdown = 0
        })
        let normalMap = loader.load(leafNormalUrl)
        texture.colorSpace = SRGBColorSpace
        texture.anisotropy = normalMap.anisotropy = this.stage.renderer.getMaxAnisotropy()
        this.textures.push(texture, normalMap)
        let foliage = new MeshStandardMaterial({ map: texture, normalMap, roughness: 0.62,
            side: DoubleSide })
        let bark = new MeshStandardNodeMaterial({ color: 0x78674c, roughness: 0.85 })
        let stemGrowth = attribute('stemGrowth', 'float')
        let taper = smoothstep(this.laurelReveal.sub(LAUREL_TIP_TAPER), this.laurelReveal, stemGrowth)
            .max(smoothstep(this.laurelExit, this.laurelExit.add(LAUREL_TIP_TAPER), stemGrowth).oneMinus())
        bark.positionNode = positionLocal.sub(attribute('stemRadialOffset', 'vec3').mul(taper))
        let budMaterial = new MeshStandardMaterial({ color: 0x82864b, roughness: 0.6 })
        let budGeometry = new SphereGeometry(0.42, 10, 8)
        this.keyLight = new DirectionalLight(0xfff1db, 2.2)
        this.keyLight.position.set(-45, 55, 85)
        this.keyLight.castShadow = true
        this.keyLight.shadow.mapSize.set(1024, 1024)
        this.keyLight.shadow.radius = SHADOW_SOFTNESS
        this.keyLight.shadow.bias = -0.00025
        this.group.add(this.keyLight, this.keyLight.target, new AmbientLight(0xe8efff, 0.68))

        let seed
        let random = () => {
            seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
            return seed / 4294967296
        }
        for (let side of [-1, 1]) {
            seed = LAUREL_SEED
            let laurel = new Group()
            laurel.scale.x = side
            this.group.add(laurel)
            let growth = new Group()
            growth.position.set(31, -20, 0)
            growth.scale.setScalar(LAUREL_SCALE)
            laurel.add(growth)
            let branches = new Group()
            branches.position.copy(growth.position).negate()
            growth.add(branches)
            let stems = [], buds = [], blades = []
            let pathPoint = (x, y, depth = 0) => new Vector3(
                growth.position.x + (357.053 - x) * PATH_SCALE,
                growth.position.y + (433.124 - y) * PATH_SCALE, depth)
            let guide = new CubicBezierCurve3(pathPoint(357.053, 433.124), pathPoint(136.551, 475.624, 0.6),
                pathPoint(-63.9478, 329.124, -0.6), pathPoint(20.0553, 0.124023))
            let knots = guide.getSpacedPoints(STEM_INTERVALS)
            for (let index = 1; index < STEM_INTERVALS; index++) {
                let progress = index / STEM_INTERVALS
                let tangent = guide.getTangentAt(progress)
                let amplitude = STEM_WANDER * Math.sin(Math.PI * progress)
                let lateral = amplitude * (2 * random() - 1)
                knots[index].x -= tangent.y * lateral
                knots[index].y += tangent.x * lateral
                knots[index].z += amplitude * (2 * random() - 1)
            }
            let branch = new CatmullRomCurve3(knots)
            let stemSamples = branch.getSpacedPoints(STEM_CLEARANCE_SAMPLES).map((point, index) => ({
                point,
                radius: MathUtils.lerp(STEM_BASE_RADIUS, STEM_TIP_RADIUS, index / STEM_CLEARANCE_SAMPLES)
                    + STEM_CLEARANCE_MARGIN
            }))
            seed = LAUREL_SEED
            stems.push(this.stemGeometry(branch, STEM_BASE_RADIUS, STEM_TIP_RADIUS, 48, 0, LAUREL_STEM_END))
            for (let index = 0; index < ATTACHMENT_COUNT; index++) {
                let terminal = index === ATTACHMENT_COUNT - 1
                let fraction = (index + 0.2 + random() * 0.5) / ATTACHMENT_COUNT
                let progress = terminal ? 1 : fraction * 0.95
                let tangent = branch.getTangentAt(progress)
                let lateral = new Vector3(-tangent.y, tangent.x, 0).normalize()
                let around = new Vector3().crossVectors(tangent, lateral)
                let lane = index % 2 === 0 ? 1 : -1
                let azimuth = (lane > 0 ? 0 : Math.PI) + (random() - 0.5) * 1.9
                let radial = lateral.multiplyScalar(Math.cos(azimuth)).addScaledVector(around, Math.sin(azimuth))
                let root = branch.getPointAt(progress).addScaledVector(radial, MathUtils.lerp(STEM_BASE_RADIUS, STEM_TIP_RADIUS, progress))
                let spread = terminal ? 0 : MathUtils.lerp(1.65, 0.24, progress) * (0.65 + random() * 0.65)
                let reach = terminal ? 0.25 : 0.48 + random() * 1.6
                let tip = root.clone().addScaledVector(radial, spread * TWIG_LENGTH_SCALE)
                    .addScaledVector(tangent, reach * TWIG_LENGTH_SCALE)
                let exit = tangent.clone().addScaledVector(radial, terminal ? 0 : MathUtils.lerp(0.65, 0.16, progress)).normalize()
                let lengthToTip = root.distanceTo(tip)
                let bend = root.clone().lerp(tip, 0.4 + random() * 0.12)
                    .addScaledVector(radial, lengthToTip * (random() - 0.4) * 0.45)
                bend.z += lengthToTip * (random() - 0.5) * 0.28
                let shoulder = tip.clone().addScaledVector(exit, -lengthToTip * (0.18 + random() * 0.12))
                let twig = new CatmullRomCurve3([root, bend, shoulder, tip])
                let twigStart = progress * LAUREL_STEM_END
                let unfoldStart = twigStart + LAUREL_TWIG_SPAN
                stems.push(this.stemGeometry(twig, 0.09 + random() * 0.09, 0.055, 6, twigStart, LAUREL_TWIG_SPAN))
                if (BUD_SITES.has(index)) {
                    let bud = new Mesh(budGeometry, budMaterial)
                    bud.position.copy(tip)
                    bud.scale.setScalar(0.72 + random() * 0.52)
                    bud.userData.unfoldStart = unfoldStart
                    buds.push(bud)
                    continue
                }
                let leaf = new Mesh(blade, foliage)
                leaf.position.copy(tip)
                let heading = twig.getTangentAt(1).lerp(tangent, LEAF_CURVE_FOLLOW).normalize()
                let angle = Math.atan2(-heading.x, heading.y)
                leaf.rotation.order = 'ZXY'
                leaf.rotation.set(Math.asin(heading.z), (random() - 0.5) * 0.9, angle)
                let length = MathUtils.lerp(10.7, 7.3, progress) * (0.85 + 0.3 * random()) * LEAF_SIZE_SCALE
                leaf.scale.set(length * MathUtils.lerp(1.45, 0.88, progress), length, length)
                blades.push(leaf)
                leaf.userData = { angle, phase: azimuth, minNudge: 0, maxNudge: 0, unfoldStart }
            }
            this.addLitMesh(branches, new Mesh(mergeGeometries(stems), bark))
            stems.forEach(geometry => geometry.dispose())
            let budsBatch
            for (let objects of [buds, blades]) {
                let batch = new InstancedMesh(objects[0].geometry, objects[0].material, objects.length)
                objects.forEach((object, index) => {
                    object.updateMatrix()
                    batch.setMatrixAt(index, object.matrix)
                })
                batch.frustumCulled = false
                this.addLitMesh(branches, batch)
                if (objects === blades) {
                    let vertexCount = branches.children.reduce((count, part) =>
                        count + part.geometry.attributes.position.count * (part.isInstancedMesh ? part.count : 1), 0)
                    this.leaves.push({ batch, blades, buds, budsBatch, branches, growth, laurel, side, stemSamples, fitPoints: new Float32Array(vertexCount * 2) })
                } else budsBatch = batch
            }
        }
        this.limitLeafNudges()
    }

    shapeLeaf(geometry, image) {
        let canvas = document.createElement('canvas')
        canvas.width = image.width
        canvas.height = image.height
        let context = canvas.getContext('2d')
        context.drawImage(image, 0, 0)
        let pixels = context.getImageData(0, 0, canvas.width, canvas.height).data
        let outline = []
        for (let y = 0; y < image.height; y++) {
            let left = image.width, right = -1
            for (let x = 0; x < image.width; x++) {
                if (pixels[(y * image.width + x) * 4 + 3] < 245) continue
                left = Math.min(left, x)
                right = x
            }
            if (right >= left) outline.push({ y, left, right })
        }
        if (!outline.length) return
        let base = outline.at(-1)
        let center = (base.left + base.right) / 2
        let { position, uv } = geometry.attributes
        for (let vertex = 0; vertex < position.count; vertex++) {
            let across = uv.getX(vertex)
            let row = outline[Math.round((1 - uv.getY(vertex)) * (outline.length - 1))]
            let x = MathUtils.lerp(row.left, row.right, across)
            let along = (base.y - row.y) / image.height
            let depth = 0.14 * along * along - 0.19 * Math.abs(across - 0.5) * Math.sin(Math.PI * along)
            position.setXYZ(vertex, (x - center) / image.width, along - 0.01, depth)
            // Sample inside the opaque blade to keep pale border pixels out of mip levels.
            let inset = Math.min(5, (row.right - row.left) / 2)
            uv.setXY(vertex, (MathUtils.lerp(row.left + inset, row.right - inset, across) + 0.5) / image.width,
                1 - (row.y + 0.5) / image.height)
        }
        position.needsUpdate = uv.needsUpdate = true
        geometry.computeVertexNormals()
        geometry.computeBoundingSphere()
        let rowWidth = geometry.parameters.widthSegments + 1
        let lastRow = geometry.parameters.heightSegments
        this.leafOutline = [
            ...Array.from({ length: lastRow + 1 }, (_, row) => new Vector3().fromBufferAttribute(position, row * rowWidth)),
            ...Array.from({ length: lastRow + 1 }, (_, row) =>
                new Vector3().fromBufferAttribute(position, (lastRow - row) * rowWidth + rowWidth - 1))
        ]
    }

    leafClearsStem(leaf, angle, stemSamples) {
        leaf.rotation.z = angle
        leaf.updateMatrix()
        let outline = this.leafOutline.map(point => point.clone().applyMatrix4(leaf.matrix))
        let left = Math.min(...outline.map(point => point.x)), right = Math.max(...outline.map(point => point.x))
        let bottom = Math.min(...outline.map(point => point.y)), top = Math.max(...outline.map(point => point.y))
        for (let { point, radius } of stemSamples) {
            if (point.x < left - radius || point.x > right + radius || point.y < bottom - radius || point.y > top + radius) continue
            let inside = false
            for (let index = 0; index < outline.length; index++) {
                let start = outline[index]
                let end = outline[(index + 1) % outline.length]
                let edgeX = end.x - start.x, edgeY = end.y - start.y
                let lengthSquared = edgeX * edgeX + edgeY * edgeY
                if (lengthSquared === 0) continue
                let offsetX = point.x - start.x, offsetY = point.y - start.y
                let progress = MathUtils.clamp((offsetX * edgeX + offsetY * edgeY) / lengthSquared, 0, 1)
                if ((offsetX - edgeX * progress) ** 2 + (offsetY - edgeY * progress) ** 2 < radius * radius) return false
                if ((start.y > point.y) !== (end.y > point.y) && point.x < start.x + edgeX * offsetY / edgeY) inside = !inside
            }
            if (inside) return false
        }
        return true
    }

    limitLeafNudges() {
        if (!this.leafOutline) return
        for (let { blades, stemSamples } of this.leaves) {
            for (let leaf of blades) {
                let { angle } = leaf.userData
                let clears = offset => this.leafClearsStem(leaf, angle + offset, stemSamples)
                let rest = 0
                if (!clears(rest)) {
                    for (let offset = LEAF_ANGLE_STEP; offset <= LEAF_REST_SEARCH; offset += LEAF_ANGLE_STEP) {
                        if (clears(offset)) { rest = offset; break }
                        if (clears(-offset)) { rest = -offset; break }
                    }
                }
                let limit = direction => {
                    let allowed = 0
                    if (!clears(rest)) return allowed
                    for (let distance = LEAF_ANGLE_STEP; distance <= LEAF_MAX_NUDGE; distance += LEAF_ANGLE_STEP) {
                        let offset = distance * direction
                        if (!clears(rest + offset)) break
                        allowed = offset
                    }
                    return allowed
                }
                leaf.userData.minNudge = limit(-1)
                leaf.userData.maxNudge = limit(1)
                leaf.userData.angle = angle + rest
                leaf.rotation.z = leaf.userData.angle
                leaf.updateMatrix()
            }
        }
    }

    addLitMesh(parent, mesh) {
        mesh.castShadow = mesh.receiveShadow = true
        parent.add(mesh)
    }

    stemGeometry(curve, baseRadius, tipRadius, segments, growthStart, growthSpan) {
        let geometry = new TubeGeometry(curve, segments, baseRadius, 8, false)
        let { position, normal, uv } = geometry.attributes
        let growth = new Float32Array(position.count)
        let radialOffsets = new Float32Array(position.count * 3)
        for (let vertex = 0; vertex < position.count; vertex++) {
            let along = uv.getX(vertex)
            let offset = (tipRadius - baseRadius) * along
            let radius = baseRadius + offset
            let normalX = normal.getX(vertex), normalY = normal.getY(vertex), normalZ = normal.getZ(vertex)
            position.setXYZ(vertex, position.getX(vertex) + normalX * offset,
                position.getY(vertex) + normalY * offset, position.getZ(vertex) + normalZ * offset)
            growth[vertex] = growthStart + along * growthSpan
            radialOffsets[vertex * 3] = normalX * radius
            radialOffsets[vertex * 3 + 1] = normalY * radius
            radialOffsets[vertex * 3 + 2] = normalZ * radius
        }
        geometry.setAttribute('stemGrowth', new Float32BufferAttribute(growth, 1))
        geometry.setAttribute('stemRadialOffset', new Float32BufferAttribute(radialOffsets, 3))
        let indices = Array.from(geometry.index.array)
        let radialSegments = geometry.parameters.radialSegments
        let lastRing = segments * (radialSegments + 1)
        for (let edge = 1; edge < radialSegments - 1; edge++) {
            indices.push(0, edge, edge + 1, lastRing, lastRing + edge + 1, lastRing + edge)
        }
        geometry.setIndex(indices)
        return geometry
    }

    drumEdgeShift(groupScale) {
        if (!this.drumTextHalfWidth) return 0
        let projectedEdge = drumScale => this.drumTextHalfWidth * drumScale
            / (1 - this.drumRadius * drumScale * groupScale / SCENE_DEPTH)
        return projectedEdge(DRUM_SCALE) - projectedEdge(ORIGINAL_DRUM_SCALE)
    }

    verticalDrumBounds(center, scale) {
        if (!this.drumRadius) return null
        let radius = this.drumRadius * DRUM_SCALE * scale
        let denominator = SCENE_DEPTH ** 2 - (radius * this.drumFrame.scale.z) ** 2
        let tangent = radius * Math.sqrt(denominator + (center * this.drumFrame.scale.z) ** 2)
        return {
            top: (center * SCENE_DEPTH + tangent) / denominator,
            bottom: (center * SCENE_DEPTH - tangent) / denominator
        }
    }

    fitLaurelHeight({ batch, blades, branches, growth, laurel, fitPoints }, drumBounds, center, scale) {
        growth.updateMatrix()
        branches.updateMatrix()
        this.branchMatrix.multiplyMatrices(growth.matrix, branches.matrix)
        let cursor = 0
        let minY = Infinity
        let maxY = -Infinity
        let record = (geometry, matrix) => {
            let vertices = geometry.attributes.position.array
            let transform = matrix.elements
            for (let index = 0; index < vertices.length; index += 3) {
                let x = vertices[index], y = vertices[index + 1], z = vertices[index + 2]
                let localY = transform[1] * x + transform[5] * y + transform[9] * z + transform[13]
                let localZ = transform[2] * x + transform[6] * y + transform[10] * z + transform[14]
                fitPoints[cursor++] = localY
                fitPoints[cursor++] = SCENE_DEPTH - scale * (LAUREL_DEPTH + laurel.scale.z * localZ)
                minY = Math.min(minY, localY)
                maxY = Math.max(maxY, localY)
            }
        }

        for (let part of branches.children) {
            if (part === batch) continue
            if (part.isInstancedMesh) {
                for (let index = 0; index < part.count; index++) {
                    part.getMatrixAt(index, this.instanceMatrix)
                    record(part.geometry, this.partMatrix.multiplyMatrices(this.branchMatrix, this.instanceMatrix))
                }
            } else record(part.geometry, this.branchMatrix)
        }
        for (let leaf of blades) {
            record(batch.geometry, this.partMatrix.multiplyMatrices(this.branchMatrix, leaf.matrix))
        }

        let topSlope = drumBounds.top
        let bottomSlope = topSlope - (topSlope - drumBounds.bottom) * LAUREL_HEIGHT_SCALE
        let heightScale = (topSlope - bottomSlope) * (SCENE_DEPTH - scale * LAUREL_DEPTH) / (scale * (maxY - minY))
        // Match the vertices that actually reach each projected edge after scaling.
        for (let pass = 0; pass < LAUREL_FIT_PASSES; pass++) {
            let top = Infinity, bottom = -Infinity
            let topVertexY = 0, bottomVertexY = 0
            for (let index = 0; index < cursor; index += 2) {
                let vertexY = fitPoints[index], depth = fitPoints[index + 1]
                let scaledY = center / scale + heightScale * vertexY
                let topLimit = topSlope * depth / scale - scaledY
                let bottomLimit = bottomSlope * depth / scale - scaledY
                if (topLimit < top) { top = topLimit; topVertexY = vertexY }
                if (bottomLimit > bottom) { bottom = bottomLimit; bottomVertexY = vertexY }
            }
            laurel.scale.y = heightScale
            laurel.position.y = top
            let gap = top - bottom
            if (Math.abs(gap) < 0.0001) break
            heightScale += gap / (topVertexY - bottomVertexY)
        }
    }

    prepareIntroTitle() {
        let viewportHeight = 2 * SCENE_DEPTH * Math.tan(MathUtils.degToRad(this.stage.camera.fov / 2))
        this.group.scale.setScalar(viewportHeight * this.pixelScale / this.stage.height)
        this.buildIntroTitle(viewportHeight, this.group.scale.x)
    }

    buildIntroTitle(viewportHeight, scale) {
        this.removeIntroTitle()
        let bounds = this.title.getBoundingClientRect()
        let viewport = this.title.closest('.awards__stage').getBoundingClientRect()
        let width = bounds.width + 2 * INTRO_TITLE_BLEED
        let height = bounds.height + 2 * INTRO_TITLE_BLEED
        if (!bounds.width || !bounds.height || !viewport.width) return
        let canvas = document.createElement('canvas')
        let density = Math.min(INTRO_TEXTURE_DENSITY, 4096 / Math.max(width, height))
        canvas.width = Math.ceil(width * density)
        canvas.height = Math.ceil(height * density)
        let context = canvas.getContext('2d')
        if (!context) return
        context.scale(canvas.width / width, canvas.height / height)
        for (let line of this.title.children) {
            let style = getComputedStyle(line)
            let baseline = line.lastElementChild.getBoundingClientRect().top - bounds.top + INTRO_TITLE_BLEED
            let tracking = parseFloat(style.letterSpacing) || 0
            context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
            context.fillStyle = style.color
            if ('letterSpacing' in context) {
                context.letterSpacing = `${tracking}px`
                context.textAlign = 'center'
                context.fillText(line.textContent, width / 2, baseline)
            } else {
                let letters = [...line.textContent]
                context.textAlign = 'left'
                let position = (width - context.measureText(line.textContent).width - tracking * letters.length) / 2
                for (let [index, letter] of letters.entries()) {
                    context.fillText(letter, position, baseline)
                    let nextLetter = letters[index + 1] ?? ''
                    position += context.measureText(letter + nextLetter).width - context.measureText(nextLetter).width + tracking
                }
            }
        }

        let geometry = new PlaneGeometry(width, height, 1, INTRO_TITLE_SEGMENTS)
        let positions = geometry.attributes.position
        let verticalCenter = viewport.top + viewport.height / 2 - (bounds.top + bounds.height / 2)
        let horizontalCenter = bounds.left + bounds.width / 2 - (viewport.left + viewport.width / 2)
        let slopePerPixel = viewportHeight / (viewport.height * SCENE_DEPTH)
        let furthestSlope = (Math.abs(verticalCenter) + height / 2) * slopePerPixel
        let radius = Math.max(this.drumRadius * DRUM_SCALE, SCENE_DEPTH * furthestSlope / (scale * Math.hypot(1, furthestSlope)))
        // Intersect camera rays with the front of the drum to match the DOM title at handoff.
        for (let vertex = 0; vertex < positions.count; vertex++) {
            let slope = (verticalCenter + positions.getY(vertex)) * slopePerPixel
            let intercept = slope * SCENE_DEPTH / scale
            let unitSlope = 1 + slope ** 2
            let depth = (slope * intercept + Math.sqrt(Math.max(0, radius ** 2 * unitSlope - intercept ** 2))) / unitSlope
            let horizontal = (horizontalCenter + positions.getX(vertex)) * slopePerPixel * (SCENE_DEPTH / scale - depth)
            positions.setXYZ(vertex, horizontal / DRUM_SCALE, (intercept - slope * depth) / DRUM_SCALE, depth / DRUM_SCALE)
        }
        geometry.computeBoundingSphere()
        let texture = new CanvasTexture(canvas)
        texture.colorSpace = SRGBColorSpace
        this.stage.renderer.initTexture(texture)
        let material = new MeshBasicNodeMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false })
        let vertical = uv().y.oneMinus()
        let front = this.titleReveal.mul(1 + 2 * TITLE_REVEAL_OVERTRAVEL).sub(TITLE_REVEAL_OVERTRAVEL)
            .add(vertical.sub(0.5).mul(TITLE_REVEAL_TILT))
        for (let { count, amplitude, travel } of TITLE_REVEAL_LOBES) {
            let phase = vertical.mul(count).add(this.titleReveal.mul(travel)).mul(2 * Math.PI)
            front = front.add(sin(phase).mul(amplitude))
        }
        let mask = smoothstep(-TITLE_REVEAL_FEATHER, TITLE_REVEAL_FEATHER, front.sub(uv().x))
        material.opacityNode = materialOpacity.mul(mask)
        this.introTitle = new Mesh(geometry, material)
        this.introTitle.rotation.x = -this.firstAwardAngle - INTRO_ROLL_ANGLE
        this.introTitle.renderOrder = 1
        this.introTitle.frustumCulled = false
        this.drum.add(this.introTitle)
        this.titleGeometryDirty = false
    }

    removeIntroTitle() {
        if (!this.introTitle) return
        this.introTitle.removeFromParent()
        this.introTitle.geometry.dispose()
        this.introTitle.material.map.dispose()
        this.introTitle.material.dispose()
        this.introTitle = null
    }

    setGrowingPart(batch, index, part, scale) {
        this.partGrowthScale.setScalar(Math.max(LAUREL_HIDDEN_SCALE, scale))
        batch.setMatrixAt(index, this.partMatrix.copy(part.matrix).scale(this.partGrowthScale))
    }

    updateIntro(progress, viewportHeight, scale) {
        let reveal = MathUtils.clamp((progress - INTRO_REVEAL_START) / (INTRO_ROLL_START - INTRO_REVEAL_START), 0, 1)
        this.titleReveal.value = easeReveal(reveal)
        this.laurelReveal.value = this.reducedMotion ? 1 : MathUtils.smoothstep(reveal, 0, 1)
        let travel = Math.max(0, progress - INTRO_ROLL_START)
        let intro = progress >= INTRO_ROLL_END ? 1 : easedTravel(travel, INTRO_EASE_DISTANCE) * INTRO_ANGULAR_SPEED / INTRO_ROLL_ANGLE
        let showTitle = reveal > 0 && intro < 1 && !this.reducedMotion
        if (showTitle && this.titleGeometryDirty) this.buildIntroTitle(viewportHeight, scale)
        if (this.introTitle) {
            this.introTitle.visible = showTitle
            this.introTitle.material.opacity = 1 - easeReveal(MathUtils.clamp((intro - INTRO_TITLE_FADE_START) / (1 - INTRO_TITLE_FADE_START), 0, 1))
        }
        if (this.reducedMotion) this.title.style.opacity = this.titleReveal.value * (1 - intro)
        this.showCaption(progress < 0 || this.previous > AWARDS_SCROLL_END ? -1 : intro < .15 ? 0 : 1)
        return intro
    }

    showCaption(index) {
        if (this.captionIndex === index) return
        let previous = this.captions[this.captionIndex]
        previous?.playOut()
        this.captionIndex = index
        let next = this.captions[index]
        if (!next) return
        next.element.style.opacity = 1
        next.playIn(previous ? previous.settings.outDuration : 0)
    }

    positionStage() {
        let camera = this.stage.camera
        let viewportHeight = 2 * SCENE_DEPTH * Math.tan(MathUtils.degToRad(camera.fov / 2))
        this.group.position.copy(camera.position)
        this.group.quaternion.copy(camera.quaternion)
        this.group.translateZ(-SCENE_DEPTH)
        this.group.scale.setScalar(viewportHeight * this.pixelScale / this.stage.height)
        return viewportHeight
    }

    resizeShadow(scale) {
        if (scale === this.shadowScale) return
        this.shadowScale = scale
        let width = scale * SHADOW_WIDTH
        Object.assign(this.keyLight.shadow.camera, { left: -width, right: width, top: width, bottom: -width,
            near: scale, far: scale * 200 })
        this.keyLight.shadow.camera.updateProjectionMatrix()
    }

    positionLaurel({ laurel, side }, scale) {
        let inset = LAUREL_INSET - this.drumEdgeShift(scale)
        let perspectiveScale = 1 - LAUREL_DEPTH * scale / SCENE_DEPTH
        laurel.scale.set(side * perspectiveScale, perspectiveScale, perspectiveScale)
        laurel.position.set(-side * inset * perspectiveScale, -LAUREL_DROP * perspectiveScale, LAUREL_DEPTH)
    }

    update(delta) {
        let progress = this.getScroll() - this.timeline.sections.awards
        this.timeline.inAwards = progress >= 0 && progress <= AWARDS_SCROLL_END + 1
        let travel = progress - (this.previous ?? progress)
        this.previous = progress
        if (!(progress > -1 && progress < AWARDS_SCROLL_END + 1)) {
            if (this.group.visible) {
                this.title.style.opacity = 0
                this.showCaption(-1)
            }
            this.group.visible = false
            this.choreographyProgress = progress
            return
        }
        let previousChoreography = this.choreographyProgress ?? progress
        let targetChoreography = MathUtils.damp(previousChoreography, progress, AWARDS_SCROLL_RESPONSE, delta)
        let speedBlend = MathUtils.smoothstep(previousChoreography, INTRO_ROLL_END, INTRO_ROLL_END + LIST_EASE_DISTANCE)
        let maxStep = MathUtils.lerp(INTRO_MAX_SCROLL_SPEED, LIST_MAX_SCROLL_SPEED, speedBlend) * delta
        this.choreographyProgress = previousChoreography + MathUtils.clamp(targetChoreography - previousChoreography, -maxStep, maxStep)
        if (Math.abs(progress - this.choreographyProgress) < AWARDS_SCROLL_SETTLE_DISTANCE) this.choreographyProgress = progress
        this.group.visible = this.choreographyProgress >= INTRO_REVEAL_START
        let exitProgress = MathUtils.smoothstep(progress, AWARDS_SCROLL_END, AWARDS_SCROLL_END + 1)
        let viewportHeight = this.positionStage()
        let scale = this.group.scale.x
        let intro = this.drumRadius ? this.updateIntro(this.choreographyProgress, viewportHeight, scale) : 0
        scale *= MathUtils.lerp(1, MAIN_SCALE, intro)
        this.group.scale.setScalar(scale)
        this.drumFrame.scale.z = MathUtils.lerp(1, DRUM_DEPTH, intro)
        this.laurelExit.value = MathUtils.lerp(-LAUREL_TIP_TAPER, LAUREL_STEM_END + LAUREL_TWIG_SPAN, exitProgress)
        let listTravel = MathUtils.clamp(this.choreographyProgress - INTRO_ROLL_END, 0, LIST_SCROLL_DISTANCE)
        let listRotation = INTRO_ANGULAR_SPEED * listTravel
            + LIST_SPEED_INCREASE * easedTravel(listTravel, LIST_EASE_DISTANCE)
            + (this.exitAngle ?? 0) * exitProgress
        this.drumOpacity.value = easeReveal(Math.min(1, intro / INTRO_AWARD_FADE_END))
        this.drum.rotation.x = this.drumRadius ? this.firstAwardAngle + (1 - intro) * INTRO_ROLL_ANGLE - listRotation : 0
        // Retire rows behind the drum so no new text rolls in from below.
        for (let { row, repeated, hideAt } of this.drumRows) {
            row.visible = (!repeated || listRotation >= Math.PI / 2) && listRotation < hideAt
        }
        let drumBounds = this.verticalDrumBounds(0, scale)
        if (drumBounds) {
            let screenScale = SCENE_DEPTH / viewportHeight
            this.drumFadeCenter.value = 0.5 - (drumBounds.top + drumBounds.bottom) * screenScale / 2
            this.drumFadeHalfHeight.value = (drumBounds.top - drumBounds.bottom) * screenScale / 2
        }
        this.resizeShadow(scale)
        this.velocity = MathUtils.damp(this.velocity, MathUtils.clamp(travel / Math.max(delta, 0.001), -2, 2), 9, delta)
        let pointer = this.stage.pointer
        this.pointerBendX = MathUtils.damp(this.pointerBendX, pointer.mouse ? pointer.x * POINTER_BEND : 0, POINTER_RESPONSE, delta)
        this.pointerBendY = MathUtils.damp(this.pointerBendY, pointer.mouse ? pointer.y * POINTER_BEND : 0, POINTER_RESPONSE, delta)
        let laurelReveal = this.laurelReveal.value
        let growthAt = part => {
            let entry = unfoldPhase(part, laurelReveal)
            let exitStart = part.userData.unfoldStart - LAUREL_TWIG_SPAN
            return entry * (1 - MathUtils.smoothstep(exitProgress, exitStart, exitStart + LAUREL_UNFOLD_SPAN))
        }
        let idleMotion = MathUtils.smoothstep(laurelReveal, LAUREL_IDLE_MOTION_START, 1)
        this.laurelFitCountdown -= delta
        let measureLaurels = drumBounds && !exitProgress && this.laurelFitCountdown <= 0
        if (measureLaurels) this.laurelFitCountdown = LAUREL_FIT_INTERVAL
        for (let foliage of this.leaves) {
            let { batch, blades, buds, budsBatch, growth, laurel, side } = foliage
            this.positionLaurel(foliage, scale)
            let unfoldingWeight = 0
            let visibleLeaves = 0
            blades.forEach((leaf, index) => {
                let { angle, phase, minNudge, maxNudge } = leaf.userData
                let unfolding = growthAt(leaf)
                if (unfolding > 0) visibleLeaves++
                unfoldingWeight += (4 * unfolding * (1 - unfolding)) ** 2
                let pointerBend = -side * this.pointerBendX * Math.cos(angle) + this.pointerBendY * Math.sin(angle)
                let nudge = idleMotion * (pointerBend + this.velocity * 0.035 * Math.sin(progress * 8 + phase))
                leaf.rotation.z = angle + MathUtils.clamp(nudge, minNudge, maxNudge)
                leaf.updateMatrix()
                this.setGrowingPart(batch, index, leaf, MathUtils.smoothstep(unfolding, 0, 1))
            })
            batch.count = exitProgress ? blades.length : visibleLeaves
            let swayTarget = BRANCH_UNFOLD_SWAY * unfoldingWeight / blades.length
            foliage.unfoldSway = MathUtils.damp(foliage.unfoldSway ?? 0, swayTarget, BRANCH_UNFOLD_RESPONSE, delta)
            growth.rotation.z = idleMotion * (this.velocity * BRANCH_SWAY - side * this.pointerBendX * POINTER_BRANCH_SHARE) + foliage.unfoldSway
            growth.rotation.x = idleMotion * this.pointerBendY * POINTER_BRANCH_SHARE
            if (foliage.reveal !== laurelReveal || foliage.exit !== exitProgress) {
                foliage.exit = exitProgress
                buds.forEach((bud, index) => this.setGrowingPart(budsBatch, index, bud, easeReveal(growthAt(bud))))
                budsBatch.instanceMatrix.needsUpdate = true
                foliage.reveal = laurelReveal
            }
            if (measureLaurels) {
                this.fitLaurelHeight(foliage, drumBounds, 0, scale)
                foliage.targetHeight = laurel.scale.y
                foliage.targetTop = laurel.position.y
            }
            if (foliage.targetHeight !== undefined) {
                foliage.height = MathUtils.damp(foliage.height ?? foliage.targetHeight, foliage.targetHeight, LAUREL_FIT_RESPONSE, delta)
                foliage.top = MathUtils.damp(foliage.top ?? foliage.targetTop, foliage.targetTop, LAUREL_FIT_RESPONSE, delta)
                laurel.scale.y = foliage.height
                laurel.position.y = foliage.top
            }
            let laurelScale = MathUtils.lerp(INTRO_LAUREL_SCALE, 1, intro)
            laurel.scale.multiplyScalar(laurelScale)
            laurel.position.x *= laurelScale * MathUtils.lerp(.72, 1, intro)
            laurel.position.y = laurel.position.y * laurelScale + MathUtils.lerp(INTRO_LAUREL_LIFT, SETTLED_LAUREL_LIFT, intro)
            laurel.rotation.z = -side * INTRO_LAUREL_ROTATION * (1 - intro)
            batch.instanceMatrix.needsUpdate = true
        }
    }

    destroy() {
        this.captions.forEach(animation => animation.destroy())
        if (this.timeline) this.timeline.inAwards = false
        this.destroyed = true
        this.removeIntroTitle()
        this.stage.remove(this)
        this.group.removeFromParent()
        this.keyLight?.dispose()
        let resources = new Set(this.textures)
        this.group.traverse(node => {
            if (node.isInstancedMesh) node.dispose()
            if (node.isMesh) { resources.add(node.geometry); resources.add(node.material) }
        })
        resources.forEach(resource => resource.dispose())
    }
}
