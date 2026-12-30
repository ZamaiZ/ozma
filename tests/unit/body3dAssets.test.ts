// @vitest-environment node
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { expect, it } from 'vitest'
import { decodeModel } from '../../src/shared/lib/body3d/format'
import { MUSCLE_IDS } from '../../src/shared/lib/muscles'

const index = JSON.parse(readFileSync('src/shared/lib/body3d/index.json', 'utf8'))
const file = readFileSync(`public${index.file}`)
const unzipped = gunzipSync(file)
const model = decodeModel(unzipped.buffer.slice(unzipped.byteOffset, unzipped.byteOffset + unzipped.byteLength) as ArrayBuffer)
const column = (at: number) => new Set(model.attributes.filter((_, i) => i % 4 === at))

it('o arquivo bate com o índice e pesa até 2,5 MB', () => {
  expect(file.length).toBe(index.bytes)
  expect(file.length).toBeLessThanOrEqual(2_500_000)
  expect(createHash('sha256').update(file).digest('hex').slice(0, 10)).toBe(index.hash)
  expect(readdirSync('public/img/body3d').sort()).toEqual(['LICENSE.txt', `corpo-${index.hash}.bin`])
})

it('os 42 músculos estão no modelo, com caixa e pontos', () => {
  const used = column(0)
  MUSCLE_IDS.forEach((id, i) => {
    expect(model.boxes[id], id).toBeDefined()
    expect(used.has(i + 1), id).toBe(true)
  })
  expect(Math.max(...used)).toBeLessThanOrEqual(MUSCLE_IDS.length)
})

it('o trapézio superior fica acima do médio, e o médio acima do inferior', () => {
  const height = (id: 'trapezio_sup' | 'trapezio_med' | 'trapezio_inf') => (model.boxes[id]!.min[1] + model.boxes[id]!.max[1]) / 2
  expect(height('trapezio_sup')).toBeGreaterThan(height('trapezio_med'))
  expect(height('trapezio_med')).toBeGreaterThan(height('trapezio_inf'))
  // nas imagens o topo é o y menor
  const spot = (id: string) => JSON.parse(readFileSync('src/shared/lib/body/index.json', 'utf8')).views['back-sup'][id][2] as number
  expect(spot('trapezio_sup')).toBeLessThan(spot('trapezio_inf'))
})

it('os músculos em leque têm as fibras em leque', () => {
  const fans = ['latissimo', 'trapezio_sup', 'trapezio_med', 'trapezio_inf', 'delt_ant', 'delt_lat', 'delt_post', 'peito_clav', 'peito_esternal', 'peito_costal', 'peitoral_menor', 'gluteo_med', 'gluteo_min'] as const
  // 4 bytes por vértice: músculo, tendão, peça e, nos 4 bits de baixo do último, o tipo (0 é músculo)
  const types = new Map<number, Set<number>>()
  for (let v = 0; v < model.attributes.length; v += 4) {
    const [muscle, , low, w] = model.attributes.subarray(v, v + 4)
    if (!muscle || w & 15) continue
    types.set(muscle, (types.get(muscle) ?? new Set()).add(model.pieces[(low + (w >> 4) * 256) * 12 + 3]))
  }
  for (const id of fans) expect([...(types.get(MUSCLE_IDS.indexOf(id) + 1) ?? [])], id).toEqual([3])
})

it('o rosto tem orelhas e a linha dos olhos fechados', () => {
  const kinds = new Set([...column(3)].map((v) => v & 15))
  expect([...kinds].sort()).toEqual([0, 1, 2, 3])
})

it('os créditos acompanham o modelo', () => {
  const license = readFileSync('public/img/body3d/LICENSE.txt', 'utf8')
  for (const part of ['BodyParts3D', 'CC BY-SA 2.1 JP', 'Z-Anatomy', 'CC BY-SA 4.0']) expect(license).toContain(part)
})
