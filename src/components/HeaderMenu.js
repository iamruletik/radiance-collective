export default class HeaderMenu {
    constructor(header, scroll) {
        this.button = header.querySelector('.header__menu')
        this.panel = header.querySelector('.header__menu-panel')
        this.links = [...this.panel.querySelectorAll('a')]
        this.scroll = scroll
    }

    setup() {
        this.button.addEventListener('click', this.toggle)
        this.panel.addEventListener('click', this.followLink)
        document.addEventListener('pointerdown', this.closeOutside)
        document.addEventListener('keydown', this.closeOnEscape)
    }

    setOpen(open) {
        if (open) {
            for (let link of this.links) {
                let destination = new URL(link.href)
                if (destination.pathname === location.pathname && destination.hash === location.hash) {
                    link.setAttribute('aria-current', destination.hash ? 'location' : 'page')
                } else link.removeAttribute('aria-current')
            }
        }
        this.panel.hidden = !open
        this.button.setAttribute('aria-expanded', String(open))
        this.button.setAttribute('aria-label', open ? 'Close menu' : 'Open menu')
    }

    toggle = () => this.setOpen(this.panel.hidden)

    closeOutside = event => {
        if (!this.panel.hidden && !this.panel.contains(event.target) && !this.button.contains(event.target)) this.setOpen(false)
    }

    closeOnEscape = event => {
        if (event.key !== 'Escape' || this.panel.hidden) return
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
        document.removeEventListener('keydown', this.closeOnEscape)
    }
}
