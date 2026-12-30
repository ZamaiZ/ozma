import type { MuscleId } from '../muscles'

/** As quatro vistas da figura: frente e costas, superficial e profunda. */
export type View = 'front-sup' | 'back-sup' | 'front-deep' | 'back-deep'

export const VIEWS: readonly View[] = ['front-sup', 'back-sup', 'front-deep', 'back-deep']

/** Quanto o músculo acende, do mais claro ao mais forte. */
export type Level = 1 | 2 | 3 | 4

export type Theme = 'light' | 'dark'

/** Natural: músculo avermelhado, tendão e osso em creme. Neutra: o tom Névoa. */
export type Finish = 'natural' | 'neutra'

/** Uma vista carregada: o relevo e o mapa, em RGBA. */
export type BodyImage = { width: number; height: number; look: Uint8ClampedArray; map: Uint8ClampedArray }

/** `[pontos, x0, y0, x1, y1]` */
export type Spot = [number, number, number, number, number]

export type BodyIndex = {
  width: number
  height: number
  thumb: { width: number; height: number }
  muscles: MuscleId[]
  views: Record<View, Partial<Record<MuscleId, Spot>>>
}
