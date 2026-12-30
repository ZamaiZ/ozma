/** As cores do visor 3D: a base e um tom por músculo (destaque ou nível). */
import { finishFor, paletteOf, type Palette, type Rgb } from '../body/palette'
import type { Finish, Level, Theme } from '../body/types'
import { MUSCLE_IDS, type MuscleId } from '../muscles'

export type Shading = {
  muscle: Rgb
  tendon: Rgb
  bone: Rgb
  /** Força das estrias das fibras. */
  fibers: number
  /** 43 × 4: vermelho, verde e azul de 0 a 1, e 1 quando o músculo tem tom. A posição é o número do músculo. */
  tones: Float32Array
}

/** Na neutra, o 3D é iluminado de outro jeito que as imagens e pede tons um pouco diferentes. */
const NEUTRA: Record<Theme, Pick<Palette, 'muscle' | 'tendon' | 'bone'>> = {
  light: { muscle: [196, 208, 200], tendon: [226, 232, 224], bone: [214, 221, 213] },
  dark: { muscle: [92, 114, 105], tendon: [132, 154, 144], bone: [78, 94, 88] },
}

type Options = { theme: Theme; finish: Finish; levels?: Partial<Record<MuscleId, Level>>; highlight?: readonly MuscleId[] }

export function shadingOf({ theme, finish, levels = {}, highlight = [] }: Options): Shading {
  const used = finishFor(finish, levels)
  const palette = paletteOf(theme, used)
  const base = used === 'natural' ? palette : NEUTRA[theme]
  const tones = new Float32Array((MUSCLE_IDS.length + 1) * 4)
  MUSCLE_IDS.forEach((id, i) => {
    const level = levels[id]
    const tone = level ? palette.levels[level - 1] : highlight.includes(id) ? palette.highlight : null
    if (tone) tones.set([tone[0] / 255, tone[1] / 255, tone[2] / 255, 1], (i + 1) * 4)
  })
  return { muscle: base.muscle, tendon: base.tendon, bone: base.bone, fibers: used === 'natural' ? 0.14 : 0.055, tones }
}
