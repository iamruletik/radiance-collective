import { cubicBezier } from 'motion'

export const REVEAL_EASE = [0.65, 0, 0.35, 1]
export const easeReveal = cubicBezier(...REVEAL_EASE)
