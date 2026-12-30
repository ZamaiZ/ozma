/** Qual vista mostra melhor os músculos e como aproximar neles. */
import type { MuscleId } from '../muscles'
import data from './index.json'
import { VIEWS, type BodyIndex, type View } from './types'

export const BODY_INDEX = data as unknown as BodyIndex

const MARGIN = 0.86
const MAX_SCALE = 3

/** A primeira vista (superficial antes) que mostra pelo menos 60% do máximo. */
export function bestView(ids: readonly MuscleId[], index: BodyIndex = BODY_INDEX): View {
  // um músculo grande não pode decidir sozinho; a base do limite é a da prova, 760×1800
  const cap = (9000 * index.width * index.height) / (760 * 1800)
  const scores = VIEWS.map((view) => ids.reduce((sum, id) => sum + Math.min(index.views[view][id]?.[0] ?? 0, cap), 0))
  const top = Math.max(...scores)
  return VIEWS[scores.findIndex((score) => score >= top * 0.6)]
}

export type Frame = { scale: number; x: number; y: number }

/**
 * Aplicado a uma caixa do tamanho do palco, com `transform-origin: 0 0` e a imagem ajustada
 * pela altura e centrada na horizontal. `visibleHeight` é o que sobra quando um painel cobre a parte de baixo.
 */
export function frameOf(
  view: View,
  ids: readonly MuscleId[],
  stage: { width: number; height: number },
  visibleHeight: number = stage.height,
  index: BodyIndex = BODY_INDEX,
): Frame {
  const spots = ids.flatMap((id) => (index.views[view][id] ? [index.views[view][id]] : []))
  if (!spots.length || !stage.width || !stage.height) return { scale: 1, x: 0, y: 0 }

  const left = Math.min(...spots.map((s) => s[1]))
  const top = Math.min(...spots.map((s) => s[2]))
  const right = Math.max(...spots.map((s) => s[3]))
  const bottom = Math.max(...spots.map((s) => s[4]))

  const fit = stage.height / index.height
  const offset = (stage.width - index.width * fit) / 2
  const room = Math.min((MARGIN * stage.width) / ((right - left) * fit), (MARGIN * visibleHeight) / ((bottom - top) * fit))
  const scale = Math.min(MAX_SCALE, Math.max(1, room))
  return {
    scale,
    x: stage.width / 2 - (offset + ((left + right) / 2) * fit) * scale,
    y: visibleHeight / 2 - ((top + bottom) / 2) * fit * scale,
  }
}

/** Frente por costas, na mesma camada. */
export const turned = (view: View): View => (view.startsWith('front') ? view.replace('front', 'back') : view.replace('back', 'front')) as View

/** Superficial por profunda, do mesmo lado. */
export const layered = (view: View): View => (view.endsWith('sup') ? view.replace('sup', 'deep') : view.replace('deep', 'sup')) as View
