import { LoadingManager } from 'three/webgpu'
import homepageMarkup from '../index.html?raw'
import Stage from './core/Stage.js'
import Awards from './webgl/Awards.js'
import settings from './settings.json'

const DOWNLOAD_URL_LIFETIME = 1000
let canvas = document.querySelector('canvas')
let button = document.querySelector('.laurel-controls button')
let status = document.querySelector('[role="status"]')
let stage = new Stage(canvas, settings.stage)

try {
    await stage.setup()
    stage.renderer.setAnimationLoop(null)
    stage.renderer.setClearColor(0x000000, 0)
    stage.camera.lookAt(0, 0, 0)
    let homepage = new DOMParser().parseFromString(homepageMarkup, 'text/html')
    let laurels = new Awards(homepage.querySelector('.awards'), { stage })
    let loader = new LoadingManager()
    let texturesReady = new Promise((resolve, reject) => {
        loader.onLoad = resolve
        loader.onError = url => reject(new Error(`Could not load ${url}`))
    })
    await Promise.all([laurels.setupLaurelPreview(loader), texturesReady])

    let render = () => {
        stage.renderer.clear()
        stage.renderScene()
    }
    let resize = () => {
        laurels.resizeLaurelPreview()
        render()
    }
    stage.add({ resize })
    resize()
    button.disabled = false

    button.addEventListener('click', () => {
        button.disabled = true
        status.textContent = ''
        render()
        canvas.toBlob(blob => {
            button.disabled = false
            if (!blob) {
                status.textContent = 'Could not export the PNG.'
                return
            }
            let url = URL.createObjectURL(blob)
            let download = document.createElement('a')
            download.href = url
            download.download = `laurels-${canvas.width}x${canvas.height}.png`
            download.click()
            setTimeout(() => URL.revokeObjectURL(url), DOWNLOAD_URL_LIFETIME)
        }, 'image/png')
    })
} catch (error) {
    status.textContent = 'Could not load the laurels preview.'
    console.error(error)
}
