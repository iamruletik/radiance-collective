//Scroll distances in viewport heights, relative to the start of Clients.
const clientsEnd = 4.26665
const shrinkEnd = clientsEnd + .3
const slidesStart = shrinkEnd + 1.5
const orbitStart = slidesStart + .8
const orbitEnd = orbitStart + 4
const slidesEnd = orbitEnd + .3
const awardsStart = slidesEnd + .8

export const sliderScroll = {
    introStart: clientsEnd,
    titleLiftEnd: slidesStart - .65,
    titleExit: slidesStart - .2,
    materialOut: { start: shrinkEnd, end: slidesStart },
    fadeIn: { start: slidesStart, end: orbitStart },
    fadeOut: { start: orbitEnd, end: slidesEnd },
    materialIn: { start: slidesEnd, end: awardsStart }
}

//Awards has its own origin. The last viewport of each sticky section is its stage.
export const INTRO_REVEAL_START = 0
export const INTRO_ROLL_START = .62
export const INTRO_ROLL_END = 1.52
export const AWARDS_SCROLL_END = 2.98
export const AWARDS_EXIT_END = AWARDS_SCROLL_END + 1
export const AWARDS_HEIGHT = AWARDS_EXIT_END + 1
export const AWARDS_GAP = awardsStart - (clientsEnd + 1)

export const homeKeyframes = [
    { scroll: 0, pose: 'rest', spinTurns: 0 },
    { section: 'showreel', scroll: -.18, pose: 'rest', spinTurns: 1 },
    { section: 'showreel', scroll: .7, pose: 'rest', spinTurns: 1 },
    { section: 'clients', scroll: 0, pose: 'clients', spinTurns: 2 },
    { section: 'clients', scroll: clientsEnd, pose: 'clients', spinTurns: 5, skipTurns: 1, easing: 'linear' },
    { section: 'clients', scroll: shrinkEnd, pose: 'clientsSmall', spinTurns: 5 },
    { section: 'clients', scroll: slidesStart, pose: 'near', spinTurns: 6 },
    { section: 'clients', scroll: slidesEnd, pose: 'near', spinTurns: 6 },
    { section: 'clients', scroll: awardsStart, pose: 'awards', spinTurns: 6 },
    { section: 'awards', scroll: AWARDS_EXIT_END, pose: 'awards', spinTurns: 6 },
    { section: 'awards', scroll: AWARDS_HEIGHT, pose: 'awards', spinTurns: 7 }
]
