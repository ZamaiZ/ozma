/**
 * Pintura e toque da figura. No mapa, R é o número do músculo (posição mais 1) e
 * G marca o que não é músculo: 255 tendão, 128 osso ou preenchimento.
 */
import { MUSCLE_IDS, type MuscleId, type MuscleLink } from '../muscles'
import { PALETTE, type Rgb } from './palette'
import type { BodyImage, Level, Theme } from './types'

const TENDON = 255
const BONE = 128
/** Distância, em pontos, da vizinhança que define o contorno do destaque. */
const EDGE = 3

export type PaintOptions = { theme: Theme; levels?: Partial<Record<MuscleId, Level>>; highlight?: readonly MuscleId[] }

export function paint(image: BodyImage, { theme, levels = {}, highlight = [] }: PaintOptions): Uint8ClampedArray {
  const { width, height, look, map } = image
  const palette = PALETTE[theme]
  const [k0, k1] = palette.shade
  const focused = highlight.length > 0

  const selected = new Uint8Array(MUSCLE_IDS.length + 1)
  for (const id of highlight) selected[MUSCLE_IDS.indexOf(id) + 1] = 1
  const tones: Rgb[] = [
    palette.muscle,
    ...MUSCLE_IDS.map((id, i) => {
      const level = levels[id]
      if (level) return palette.levels[level - 1]
      return selected[i + 1] ? palette.highlight : palette.muscle
    }),
  ]

  const out = new Uint8ClampedArray(width * height * 4)
  const row = width * 4
  const back = palette.background
  for (let y = 0, o = 0; y < height; y++)
    for (let x = 0; x < width; x++, o += 4) {
      const alpha = look[o + 3]
      if (!alpha) continue
      const flag = map[o + 1]
      const own = flag ? 0 : map[o]
      const tone = flag === TENDON ? palette.tendon : flag === BONE ? palette.bone : tones[own]
      const shade = k0 + (k1 * look[o]) / 255
      let r = tone[0] * shade
      let g = tone[1] * shade
      let b = tone[2] * shade
      if (focused) {
        if (selected[own]) {
          const inside =
            x >= EDGE && x < width - EDGE && y >= EDGE && y < height - EDGE &&
            selected[map[o - EDGE * 4]] && selected[map[o + EDGE * 4]] && selected[map[o - EDGE * row]] && selected[map[o + EDGE * row]]
          if (!inside) [r, g, b] = palette.outline
        } else {
          r = r * 0.4 + back[0] * 0.6
          g = g * 0.4 + back[1] * 0.6
          b = b * 0.4 + back[2] * 0.6
        }
      }
      out[o] = r
      out[o + 1] = g
      out[o + 2] = b
      out[o + 3] = alpha
    }
  return out
}

/**
 * O músculo no ponto, ou o mais próximo até `radius` pontos (dedo não é mira).
 * No tendão só vale o dono dele (R); em osso, e em tendão sem dono, a folga cai para um terço.
 */
export function muscleAt(image: BodyImage, x: number, y: number, radius: number): MuscleId | null {
  const { width, height, map } = image
  const cx = Math.round(x)
  const cy = Math.round(y)
  const inside = cx >= 0 && cy >= 0 && cx < width && cy < height
  const at = inside ? (cy * width + cx) * 4 : 0
  const flag = inside ? map[at + 1] : 0
  const owner = flag === TENDON ? map[at] : 0
  const limit = flag && !owner ? radius / 3 : radius
  const reach = Math.ceil(limit)
  let found: MuscleId | null = null
  let nearest = limit * limit
  for (let py = Math.max(0, cy - reach); py <= Math.min(height - 1, cy + reach); py++)
    for (let px = Math.max(0, cx - reach); px <= Math.min(width - 1, cx + reach); px++) {
      const distance = (px - cx) ** 2 + (py - cy) ** 2
      if (distance > nearest || (found && distance === nearest)) continue
      const o = (py * width + px) * 4
      if (!map[o] || map[o + 1] || (owner && map[o] !== owner)) continue
      found = MUSCLE_IDS[map[o] - 1]
      nearest = distance
    }
  return found
}

/** Como um exercício acende: o principal mais que o auxiliar. */
export function levelsOfLinks(links: readonly MuscleLink[]): Partial<Record<MuscleId, Level>> {
  const levels: Partial<Record<MuscleId, Level>> = {}
  for (const { muscle, role } of links) if (role === 'principal') levels[muscle] = 3
  for (const { muscle, role } of links) if (role === 'auxiliar') levels[muscle] ??= 1
  return levels
}
