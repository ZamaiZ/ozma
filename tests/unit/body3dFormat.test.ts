// @vitest-environment node
import { gunzipSync } from 'node:zlib'
import { expect, it } from 'vitest'
import { decodeModel } from '../../src/shared/lib/body3d/format'
import { packModel, type Geometry } from '../../tools/body3d/pack'

const g: Geometry = {
  positions: new Float32Array([0, 0, 0, 10, 0, 0, 0, 20, 0, 10, 20, 5]),
  attributes: new Uint8Array([1, 0, 1, 0, 1, 255, 1, 0, 0, 0, 0, 1, 42, 0, 44, 16]),
  ao: new Uint8Array([255, 128, 200, 100, 0, 0, 10, 20]),
  indices: new Uint32Array([0, 1, 2, 2, 1, 3]),
  ranges: { both: [0, 3], sup: [3, 3], deep: [6, 0] },
  pieces: [0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 2, 3, 1, 1, 0, 0, 0.5, 0, 1, 0, 7],
  boxes: { latissimo: { min: [0, 0, 0], max: [10, 20, 5] } },
}
const raw = () => {
  const b = gunzipSync(packModel(g))
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer
}

it('o modelo volta igual', () => {
  const m = decodeModel(raw())
  m.positions.forEach((v, i) => expect(v).toBeCloseTo(g.positions[i], 2))
  expect([...m.indices]).toEqual([...g.indices])
  expect([...m.attributes]).toEqual([...g.attributes])
  expect([...m.ao]).toEqual([...g.ao])
  expect([...m.pieces]).toEqual(g.pieces)
  expect(m.ranges).toEqual(g.ranges)
  expect(m.boxes).toEqual(g.boxes)
  expect([m.min, m.max]).toEqual([[0, 0, 0], [10, 20, 5]])
})

it('as normais saem dos triângulos', () => expect([...decodeModel(raw()).normals.slice(0, 3)]).toEqual([0, 0, 127]))

it('arquivo cortado ou que não é modelo é recusado', () => {
  expect(() => decodeModel(raw().slice(0, -8))).toThrow('modelo inválido')
  expect(() => decodeModel(new ArrayBuffer(2))).toThrow('modelo inválido')
})
