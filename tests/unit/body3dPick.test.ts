// @vitest-environment node
import { expect, it } from 'vitest'
import { nearestMuscle } from '../../src/shared/lib/body3d/pick'

/** Quadrado de (2r+1)² pontos RGBA; R = músculo, B = tipo. */
const square = (r: number, dots: [number, number, number, number?][]) => {
  const side = 2 * r + 1
  const px = new Uint8Array(side * side * 4)
  for (const [x, y, muscle, kind = 0] of dots) px.set([muscle, 0, kind, 255], (y * side + x) * 4)
  return px
}

it('escolhe o músculo mais perto do centro dentro da folga', () => {
  expect(nearestMuscle(square(2, [[0, 2, 5], [3, 2, 7]]), 2)).toBe(7)
  expect(nearestMuscle(square(2, [[0, 0, 5]]), 2)).toBe(0)
})

it('osso, orelha e vazio não são escolhidos', () => {
  expect(nearestMuscle(square(2, [[2, 2, 9, 1], [3, 2, 9, 2], [4, 2, 4]]), 2)).toBe(4)
  expect(nearestMuscle(square(2, []), 2)).toBe(0)
})
