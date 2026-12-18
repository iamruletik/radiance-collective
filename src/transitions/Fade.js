import { Transition } from '@unseenco/taxi'
import { animate } from 'motion'
import settings from '../settings.json'

//Placeholder page transition until the real one is designed
export default class Fade extends Transition {
    onLeave({ from, trigger, done }) {
        const { duration, ease } = settings.transition
        let returningHome = (trigger?.pathname ?? location.pathname) === '/'
        animate(from, { opacity: 0 }, { duration: returningHome ? .75 : duration, ease }).then(done)
    }

    onEnter({ to, done }) {
        const { duration, ease } = settings.transition
        animate(to, { opacity: [0, 1] }, { duration: to.matches('[data-page="home"]') ? .95 : duration, ease }).then(done)
    }
}
