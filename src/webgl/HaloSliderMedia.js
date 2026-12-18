import { TextureLoader, Texture, CanvasTexture, SRGBColorSpace } from 'three/webgpu'
import { PROJECTS, PROJECT_ASSET_PATH } from './projects.js'

const VIDEO_MAX_WIDTH = 1280
const IMAGE_RETRY_DELAY = 1000
const IMAGE_MAX_ATTEMPTS = 3

export default class HaloSliderMedia {
    constructor(renderer) {
        this.renderer = renderer
        this.loader = new TextureLoader()
        this.images = []
        this.textures = []
        this.videos = []
        this.destroyed = false
    }

    setup() {
        this.maps = PROJECTS.map((project, index) => {
            let cover = this.createMedia(project.cover, index)
            let hover = project.hover ? this.createMedia(project.hover, index) : cover
            return { cover, hover }
        })
    }

    createMedia(file, panelIndex) {
        let url = PROJECT_ASSET_PATH + file
        if (!file.endsWith('.mp4')) {
            let map = new Texture()
            map.colorSpace = SRGBColorSpace
            this.textures.push(map)
            this.images.push({ url, map })
            return map
        }

        let video = document.createElement('video')
        video.muted = true
        video.loop = true
        video.playsInline = true
        video.preload = 'auto'
        video.crossOrigin = 'anonymous'
        let canvas = document.createElement('canvas')
        canvas.width = canvas.height = 1
        let context = canvas.getContext('2d', { alpha: false })
        let map = new CanvasTexture(canvas)
        map.colorSpace = SRGBColorSpace
        map.generateMipmaps = false
        map.minFilter = map.magFilter
        let media = { panelIndex, playing: false, url, video, canvas, context, map, lastTime: -1 }
        video.addEventListener('loadeddata', () => {
            if (!this.destroyed) this.updateVideoFrame(media)
        })
        video.addEventListener('error', () => console.warn('Project video failed to load', url))
        this.videos.push(media)
        this.textures.push(map)
        return map
    }

    load() {
        if (this.loading) return this.loading
        if (this.destroyed) return Promise.reject(new Error('Project slider was destroyed'))
        this.loading = Promise.all([
            ...this.images.map(media => this.loadImage(media)),
            ...this.videos.map(media => this.loadVideo(media))
        ])
        return this.loading
    }

    loadImage(media, attempt = 1) {
        return new Promise((resolve, reject) => {
            this.loader.load(media.url, loaded => {
                if (this.destroyed) {
                    loaded.dispose()
                    reject(new Error('Project slider was destroyed'))
                    return
                }
                media.map.image = loaded.image
                media.map.needsUpdate = true
                media.map.userData.ready = true
                loaded.dispose()
                this.renderer.initTexture(media.map)
                resolve()
            }, undefined, error => {
                if (this.destroyed || attempt >= IMAGE_MAX_ATTEMPTS) {
                    reject(new Error(`Project image failed to load: ${media.url}`, { cause: error }))
                    return
                }
                setTimeout(() => {
                    this.loadImage(media, attempt + 1).then(resolve, reject)
                }, IMAGE_RETRY_DELAY)
            })
        })
    }

    loadVideo(media) {
        return new Promise((resolve, reject) => {
            let { video, url } = media
            let cleanup = () => {
                video.removeEventListener('loadeddata', onLoaded)
                video.removeEventListener('error', onError)
            }
            let onLoaded = () => {
                cleanup()
                try {
                    this.updateVideoFrame(media)
                    if (!media.map.userData.ready) throw new Error('The first video frame is unavailable')
                    this.renderer.initTexture(media.map)
                    resolve()
                } catch (error) {
                    reject(error)
                }
            }
            let onError = () => {
                cleanup()
                reject(new Error(`Project video failed to load: ${url}`))
            }
            video.addEventListener('loadeddata', onLoaded)
            video.addEventListener('error', onError)
            video.src = url
            video.load()
        })
    }

    update(panels) {
        for (let media of this.videos) {
            let playing = panels?.[media.panelIndex]?.mesh.visible ?? false
            if (playing !== media.playing) this.setVideoPlaying(media, playing)
            if (playing && !media.video.requestVideoFrameCallback) this.updateVideoFrame(media)
        }
    }

    setVideoPlaying(media, playing) {
        let { video } = media
        media.playing = playing
        if (!playing) {
            video.pause()
            if (media.frame != null) video.cancelVideoFrameCallback(media.frame)
            media.frame = null
            return
        }
        video.play().catch(() => {})
        if (!video.requestVideoFrameCallback) return
        let onFrame = () => {
            if (!media.playing || this.destroyed) return
            this.updateVideoFrame(media)
            media.frame = video.requestVideoFrameCallback(onFrame)
        }
        media.frame = video.requestVideoFrameCallback(onFrame)
    }

    updateVideoFrame(media) {
        let { video, canvas, context, map } = media
        if (!context || video.readyState < 2 || !video.videoWidth || media.lastTime === video.currentTime) return
        let width = Math.min(VIDEO_MAX_WIDTH, video.videoWidth)
        let height = Math.max(1, Math.round(width * video.videoHeight / video.videoWidth))
        if (canvas.width !== width || canvas.height !== height) {
            map.dispose()
            canvas.width = width
            canvas.height = height
        }
        context.drawImage(video, 0, 0, width, height)
        map.needsUpdate = true
        map.userData.ready = true
        media.lastTime = video.currentTime
    }

    destroy() {
        this.destroyed = true
        this.update([])
        this.videos.forEach(({ video }) => { video.pause(); video.removeAttribute('src'); video.load() })
        this.textures.forEach(map => map.dispose())
    }
}
