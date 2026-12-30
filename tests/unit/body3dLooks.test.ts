// @vitest-environment node
import { expect, it } from 'vitest'
import { shadingOf } from '../../src/shared/lib/body3d/looks'

const tone = (t: Float32Array, n: number) => [...t.slice(n * 4, n * 4 + 4)].map((v) => Math.round(v * 255))

it('natural: músculo vermelho e destaque só no escolhido', () => {
  const s = shadingOf({ theme: 'light', finish: 'natural', highlight: ['latissimo'] })
  expect(s.muscle).toEqual([178, 78, 58])
  expect(s.fibers).toBe(0.14)
  expect(tone(s.tones, 1)).toEqual([58, 190, 136, 255])
  expect(tone(s.tones, 2)[3]).toBe(0)
})

it('com níveis a base é neutra e o nível vale mais que o destaque', () => {
  const s = shadingOf({ theme: 'light', finish: 'natural', levels: { latissimo: 3 }, highlight: ['latissimo'] })
  expect(s.muscle).toEqual([196, 208, 200])
  expect(s.fibers).toBe(0.055)
  expect(tone(s.tones, 1)).toEqual([29, 122, 91, 255])
})
