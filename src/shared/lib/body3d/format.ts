/**
 * Lê o arquivo do modelo (já descompactado). Cabeçalho JSON seguido dos vetores, com os bytes
 * agrupados por posição (todos os baixos, depois os altos), o que compacta bem melhor.
 * Quem grava é `tools/body3d/pack.ts`.
 */
import type { Model } from './types'

const invalid = () => new Error('modelo inválido')
const align = (n: number) => Math.ceil(n / 4) * 4

type Header = Pick<Model, 'min' | 'max' | 'ranges' | 'boxes'> & {
  v: number
  vertices: number
  indices: number
  step: number
  pieces: number[]
}

function headerOf(buffer: ArrayBuffer): { header: Header; at: number } {
  if (buffer.byteLength < 4) throw invalid()
  const length = new DataView(buffer).getUint32(0, true)
  if (4 + length > buffer.byteLength) throw invalid()
  try {
    const header = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, length))) as Header
    if (header.v === 1) return { header, at: 4 + length }
  } catch {
    /* cai no erro abaixo */
  }
  throw invalid()
}

export function decodeModel(buffer: ArrayBuffer): Model {
  const { header, at: start } = headerOf(buffer)
  const { vertices: V, indices: I, min, max, step, ranges, boxes } = header
  if (align(start + V * 12) + I * 4 !== buffer.byteLength) throw invalid()

  let at = start
  /** Desfaz o agrupamento de `count` números de `width` bytes. */
  const take = (count: number, width: number) => {
    const source = new Uint8Array(buffer, at, count * width)
    const out = new Uint8Array(count * width)
    for (let b = 0; b < width; b++) for (let k = 0; k < count; k++) out[k * width + b] = source[b * count + k]
    at += count * width
    return out.buffer
  }
  const deltas = new Uint16Array(take(V * 3, 2))
  const attributes = new Uint8Array(take(V, 4))
  const ao = new Uint8Array(take(V, 2))
  at = align(at)
  const zigzag = new Uint32Array(take(I, 4))

  const positions = new Float32Array(V * 3)
  const previous = [0, 0, 0]
  for (let k = 0; k < V * 3; k++) {
    const axis = k % 3
    previous[axis] = (previous[axis] + deltas[k]) & 0xffff
    positions[k] = min[axis] + previous[axis] * step
  }

  const indices = new Uint32Array(I)
  for (let k = 0, last = 0; k < I; k++) {
    last += (zigzag[k] >>> 1) ^ -(zigzag[k] & 1)
    indices[k] = last
  }

  return { min, max, ranges, boxes, pieces: Float32Array.from(header.pieces), positions, normals: normalsOf(positions, indices), attributes, ao, indices }
}

/** A normal de cada vértice é a soma das normais dos triângulos que o tocam. */
function normalsOf(pos: Float32Array, indices: Uint32Array): Int8Array {
  const sum = new Float32Array(pos.length)
  for (let t = 0; t < indices.length; t += 3) {
    const a = indices[t] * 3
    const b = indices[t + 1] * 3
    const c = indices[t + 2] * 3
    const ux = pos[b] - pos[a]
    const uy = pos[b + 1] - pos[a + 1]
    const uz = pos[b + 2] - pos[a + 2]
    const vx = pos[c] - pos[a]
    const vy = pos[c + 1] - pos[a + 1]
    const vz = pos[c + 2] - pos[a + 2]
    const x = uy * vz - uz * vy
    const y = uz * vx - ux * vz
    const z = ux * vy - uy * vx
    for (const v of [a, b, c]) {
      sum[v] += x
      sum[v + 1] += y
      sum[v + 2] += z
    }
  }
  const out = new Int8Array((pos.length / 3) * 4)
  for (let v = 0; v < pos.length / 3; v++) {
    const length = Math.hypot(sum[v * 3], sum[v * 3 + 1], sum[v * 3 + 2]) || 1
    for (let a = 0; a < 3; a++) out[v * 4 + a] = (sum[v * 3 + a] / length) * 127
  }
  return out
}
