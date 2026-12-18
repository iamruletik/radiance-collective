import { PROJECTS, PROJECT_ASSET_PATH } from '../webgl/projects.js'

export default class ProjectGallery {
    constructor(button, { scroll }) {
        this.button = button
        this.scroll = scroll
        this.dialog = document.createElement('dialog')
        this.dialog.className = 'project-dialog'
        this.dialog.setAttribute('aria-label', 'Selected projects')
        this.dialog.setAttribute('data-lenis-prevent', '')
    }

    setup() {
        this.button.addEventListener('click', this.open)
        this.dialog.addEventListener('close', this.onClose)
    }

    open = () => {
        if (this.dialog.open || this.scroll.isStopped) return
        if (!this.dialog.isConnected) {
            let close = document.createElement('button')
            close.type = 'button'
            close.textContent = 'Close projects'
            close.addEventListener('click', () => this.dialog.close())
            let grid = document.createElement('div')
            grid.className = 'project-grid'
            ProjectGallery.populate(grid)
            this.dialog.append(close, grid)
            document.body.append(this.dialog)
        }
        this.dialog.showModal()
        this.scroll.stop()
    }

    onClose = () => {
        this.dialog.querySelectorAll('video').forEach(video => video.pause())
        this.scroll.start()
        this.button.focus({ preventScroll: true })
    }

    static populate(projects) {
        for (let project of PROJECTS) {
            let card = document.createElement('figure')
            let caption = document.createElement('figcaption')
            caption.textContent = project.caption + ' (' + project.services + ')'
            let video = project.cover.endsWith('.mp4')
            let media = document.createElement(video ? 'video' : 'img')
            if (video) {
                media.controls = true
                media.playsInline = true
                media.preload = 'metadata'
                media.setAttribute('aria-label', project.name)
            } else {
                media.loading = 'lazy'
                media.alt = project.name
            }
            media.src = PROJECT_ASSET_PATH + project.cover
            card.append(media, caption)
            projects.append(card)
        }
    }

    destroy() {
        this.button.removeEventListener('click', this.open)
        this.dialog.removeEventListener('close', this.onClose)
        this.dialog.close()
        this.dialog.remove()
    }
}
