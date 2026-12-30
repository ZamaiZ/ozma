import type { Theme } from './types'

export type Rgb = readonly [number, number, number]

export type Palette = {
  background: Rgb
  muscle: Rgb
  tendon: Rgb
  bone: Rgb
  /** Níveis 1 a 4. */
  levels: readonly [Rgb, Rgb, Rgb, Rgb]
  /** Destaque de um músculo sem nível. */
  highlight: Rgb
  outline: Rgb
  /** `k0, k1`: cada canal vira `tom × (k0 + k1 × cinza ÷ 255)`. */
  shade: readonly [number, number]
}

export const PALETTE: Record<Theme, Palette> = {
  light: {
    background: [234, 244, 238],
    muscle: [196, 208, 200],
    tendon: [224, 230, 222],
    bone: [210, 218, 211],
    levels: [[168, 224, 196], [88, 186, 142], [29, 122, 91], [17, 84, 98]],
    highlight: [88, 186, 142],
    outline: [4, 40, 28],
    shade: [0.36, 0.76],
  },
  dark: {
    background: [8, 16, 14],
    muscle: [72, 92, 84],
    tendon: [112, 134, 124],
    bone: [52, 66, 61],
    levels: [[44, 98, 78], [62, 150, 114], [128, 232, 188], [132, 214, 238]],
    highlight: [128, 232, 188],
    outline: [240, 255, 248],
    shade: [0.3, 0.95],
  },
}
