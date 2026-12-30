// @vitest-environment node
import { expect, it } from 'vitest'
import { bestView, frameOf, layered, turned } from '../../src/shared/lib/body/views'
import type { BodyIndex } from '../../src/shared/lib/body/types'

const base = { width: 760, height: 1800 } as const
const index = { ...base, views: {
  'front-sup': { peito_esternal: [38967, 200, 300, 560, 500] },
  'back-sup': { peito_esternal: [279, 0, 0, 1, 1], latissimo: [63163, 220, 500, 540, 800] },
  'front-deep': {},
  'back-deep': { romboide_maior: [9648, 300, 300, 460, 450] },
} } as unknown as BodyIndex

it('escolhe a vista que mais mostra', () => {
  expect(bestView(['peito_esternal'], index)).toBe('front-sup')
  expect(bestView(['latissimo'], index)).toBe('back-sup')
  expect(bestView(['romboide_maior'], index)).toBe('back-deep')
  expect(bestView([], index)).toBe('front-sup')
})

it('aproxima no músculo, até 3×, dentro da parte visível', () => {
  const small = { width: 100, height: 200, views: { 'front-sup': { latissimo: [800, 40, 40, 60, 80] } } } as unknown as BodyIndex
  const stage = { width: 200, height: 400 }
  expect(frameOf('front-sup', ['latissimo'], stage, 400, small)).toEqual({ scale: 3, x: -200, y: -160 })
  const half = frameOf('front-sup', ['latissimo'], stage, 200, small)
  expect(half.scale).toBeCloseTo(2.15)
  expect(half.x).toBeCloseTo(-115)
  expect(half.y).toBeCloseTo(-158)
  expect(frameOf('front-sup', [], stage, 400, small)).toEqual({ scale: 1, x: 0, y: 0 })
})

it('vira e troca de camada', () => {
  expect(turned('front-deep')).toBe('back-deep')
  expect(layered('back-sup')).toBe('back-deep')
})
