import type { MuscleId } from '../muscles'
import type { Finish, Level, Theme } from './types'

export type Rgb = readonly [number, number, number]

export type Palette = {
  muscle: Rgb
  tendon: Rgb
  bone: Rgb
  /** Níveis 1 a 4. */
  levels: readonly [Rgb, Rgb, Rgb, Rgb]
  /** Destaque de um músculo sem nível: só a cor, sem contorno. */
  highlight: Rgb
  /** `k0, k1`: cada canal vira `tom × (k0 + k1 × cinza ÷ 255)`. */
  shade: readonly [number, number]
}

export const PALETTE: Record<Theme, Palette> = {
  light: {
    muscle: [196, 208, 200],
    tendon: [224, 230, 222],
    bone: [210, 218, 211],
    levels: [[168, 224, 196], [88, 186, 142], [29, 122, 91], [17, 84, 98]],
    highlight: [88, 186, 142],
    shade: [0.36, 0.76],
  },
  dark: {
    muscle: [72, 92, 84],
    tendon: [112, 134, 124],
    bone: [52, 66, 61],
    levels: [[44, 98, 78], [62, 150, 114], [128, 232, 188], [132, 214, 238]],
    highlight: [128, 232, 188],
    shade: [0.3, 0.95],
  },
}

/** O que a figura natural troca na paleta. */
export const NATURAL: Record<Theme, Pick<Palette, 'muscle' | 'tendon' | 'bone' | 'highlight'>> = {
  light: { muscle: [178, 78, 58], tendon: [230, 210, 176], bone: [226, 214, 188], highlight: [58, 190, 136] },
  dark: { muscle: [150, 66, 50], tendon: [190, 172, 142], bone: [178, 168, 146], highlight: [96, 220, 168] },
}

/** Onde há níveis a base é sempre neutra: os tons de nível não se leem sobre músculo vermelho. */
export const finishFor = (finish: Finish, levels: Partial<Record<MuscleId, Level>> = {}): Finish => (Object.keys(levels).length ? 'neutra' : finish)

export const paletteOf = (theme: Theme, finish: Finish): Palette => (finish === 'natural' ? { ...PALETTE[theme], ...NATURAL[theme] } : PALETTE[theme])
