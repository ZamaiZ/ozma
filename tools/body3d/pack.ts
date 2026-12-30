/** Grava o modelo no formato que `src/shared/lib/body3d/format.ts` lê, já em gzip. */
import { gzipSync } from 'node:zlib'
import type { Model, Vec3 } from '../../src/shared/lib/body3d/types.ts'

export type Geometry = {
  positions: Float32Array
  attributes: Uint8Array
  ao: Uint8Array
  indices: Uint32Array
  ranges: Model['ranges']
  /** 12 números por peça. */
  pieces: number[]
  boxes: Model['boxes']
}

const bytes = (a: ArrayBufferView) => Buffer.from(a.buffer, a.byteOffset, a.byteLength)

/** Bytes agrupados por posição: o gzip rende bem mais. */
function planes(source: Buffer, width: number): Buffer {
  const out = Buffer.alloc(source.length)
  const count = source.length / width
  for (let k = 0; k < count; k++) for (let b = 0; b < width; b++) out[b * count + k] = source[k * width + b]
  return out
}

const padTo4 = (length: number) => (4 - (length % 4)) % 4
const round = (v: number) => +v.toFixed(3)

export function packModel({ positions, attributes, ao, indices, ranges, pieces, boxes }: Geometry): Buffer {
  const vertices = positions.length / 3
  const min: Vec3 = [Infinity, Infinity, Infinity]
  const max: Vec3 = [-Infinity, -Infinity, -Infinity]
  for (let k = 0; k < positions.length; k += 3)
    for (let a = 0; a < 3; a++) {
      min[a] = Math.min(min[a], positions[k + a])
      max[a] = Math.max(max[a], positions[k + a])
    }
  const step = Math.max(...max.map((m, a) => m - min[a])) / 65535 || 1

  const deltas = new Uint16Array(positions.length)
  const previous = [0, 0, 0]
  for (let k = 0; k < positions.length; k++) {
    const q = Math.round((positions[k] - min[k % 3]) / step)
    deltas[k] = (q - previous[k % 3]) & 0xffff
    previous[k % 3] = q
  }

  const zigzag = new Uint32Array(indices.length)
  for (let k = 0, last = 0; k < indices.length; k++) {
    const d = indices[k] - last
    last = indices[k]
    zigzag[k] = ((d << 1) ^ (d >> 31)) >>> 0
  }

  const header = Buffer.from(
    JSON.stringify({ v: 1, vertices, indices: indices.length, min, max, step, ranges, pieces: pieces.map(round), boxes }),
  )
  const pad = padTo4(header.length)
  const size = Buffer.alloc(4)
  size.writeUInt32LE(header.length + pad)
  const body = [planes(bytes(deltas), 2), planes(bytes(attributes), 4), planes(bytes(ao), 2)]
  const before = 4 + header.length + pad + body.reduce((sum, b) => sum + b.length, 0)
  const file = Buffer.concat([size, header, Buffer.alloc(pad, 32), ...body, Buffer.alloc(padTo4(before)), planes(bytes(zigzag), 4)])
  return gzipSync(file, { level: 9 })
}
