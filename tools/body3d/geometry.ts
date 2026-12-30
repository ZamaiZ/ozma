/**
 * Da geometria do atlas aos vetores do modelo 3D: solda, simplifica, calcula a sombra de cada
 * ponto nas duas camadas, tira o que não se vê e separa o que é comum, só superficial e só profundo.
 */
import { MeshoptSimplifier } from 'three/examples/jsm/libs/meshopt_simplifier.module.js'
import type { Box, Range, Vec3 } from '../../src/shared/lib/body3d/types.ts'
import { MUSCLE_IDS } from '../../src/shared/lib/muscles.ts'
import { idOf, removedInDeep } from '../body/atlas.ts'
import type { Mesh } from '../body/load.ts'
import { BONE_MARGIN, cutMesh, MUSCLE_MARGIN, type Atlas } from './assemble.ts'
import { fiberOf } from './fibers.ts'
import type { Geometry } from './pack.ts'

type Layer = 'sup' | 'deep'
const LAYERS: Layer[] = ['sup', 'deep']

type Solid = { pos: Float32Array; nor: Float32Array; tend: Float32Array; idx: Uint32Array }

type Part = Solid & {
  muscle: number
  /** 0 músculo, 1 osso, 2 orelha, 3 linha das pálpebras. */
  kind: number
  fiber: number[] | null
  shade?: number[]
  in: Record<Layer, boolean>
  seen: Record<Layer, number>
  ao: Partial<Record<Layer, Float32Array>>
}

const TENDON = /Tendon|Ligament|Fascia/

/** O reto do abdome aparece: estes pontos ficam logo na frente dele. */
function rectusCover(muscles: Mesh[]) {
  const depth = new Map<string, number>()
  const cell = (x: number, y: number) => `${Math.round(x / 0.25)},${Math.round(y / 0.25)}`
  for (const m of muscles) {
    if (!/Rectus_abdominis/.test(m.name)) continue
    const p = m.pos
    for (let t = 0; t < p.length; t += 9)
      for (let a = 0; a <= 5; a++)
        for (let b = 0; b <= 5 - a; b++) {
          const u = a / 5
          const v = b / 5
          const w = 1 - u - v
          const z = u * p[t + 2] + v * p[t + 5] + w * p[t + 8]
          const k = cell(u * p[t] + v * p[t + 3] + w * p[t + 6], u * p[t + 1] + v * p[t + 4] + w * p[t + 7])
          if (z > (depth.get(k) ?? -1e9)) depth.set(k, z)
        }
  }
  return (x: number, y: number, z: number) => {
    const r = depth.get(cell(x, y))
    return r !== undefined && z > r - 0.3 && z - r < 3
  }
}

/** Solda por posição e marca quanto de cada ponto é tendão. */
function solder(mesh: Mesh, isMuscle: boolean, coversRectus: (x: number, y: number, z: number) => boolean): Solid {
  const p = mesh.pos
  const count = p.length / 9
  const pale = isMuscle && /thoracolumbar|Linea_alba|retinaculum|tract|tendon|aponeurosis/i.test(mesh.name)
  const tendon = new Uint8Array(count)
  if (isMuscle && !/Epicranial/.test(mesh.name))
    for (const g of mesh.groups) if (TENDON.test(g.material)) tendon.fill(1, g.start / 3, (g.start + g.count) / 3)
  const oblique = /abdominal_oblique/.test(mesh.name)

  const seen = new Map<string, number>()
  const pos: number[] = []
  const nor: number[] = []
  const tend: number[] = []
  const uses: number[] = []
  const idx: number[] = []
  for (let t = 0; t < count; t++) {
    const o = t * 9
    const isTendon = pale || tendon[t] === 1
    if (oblique && isTendon && coversRectus((p[o] + p[o + 3] + p[o + 6]) / 3, (p[o + 1] + p[o + 4] + p[o + 7]) / 3, (p[o + 2] + p[o + 5] + p[o + 8]) / 3))
      continue
    const face: number[] = []
    for (let k = 0; k < 3; k++) {
      const q = o + k * 3
      const key = `${Math.round(p[q] * 500)},${Math.round(p[q + 1] * 500)},${Math.round(p[q + 2] * 500)}`
      let v = seen.get(key)
      if (v === undefined) {
        v = tend.length
        seen.set(key, v)
        pos.push(p[q], p[q + 1], p[q + 2])
        nor.push(0, 0, 0)
        tend.push(0)
        uses.push(0)
      }
      for (let a = 0; a < 3; a++) nor[v * 3 + a] += mesh.nor[q + a]
      tend[v] += isTendon ? 1 : 0
      uses[v]++
      face.push(v)
    }
    if (face[0] !== face[1] && face[1] !== face[2] && face[0] !== face[2]) idx.push(...face)
  }
  return { pos: Float32Array.from(pos), nor: Float32Array.from(nor), tend: Float32Array.from(tend, (v, i) => v / uses[i]), idx: Uint32Array.from(idx) }
}

function simplify(solid: Solid, ratio: number): Solid | null {
  if (solid.idx.length < 3) return null
  const target = Math.max(Math.min(solid.idx.length, 180), Math.floor((solid.idx.length * ratio) / 3) * 3)
  const [idx] = MeshoptSimplifier.simplify(solid.idx, solid.pos, 3, target, 0.02, [])
  const [remap, used] = MeshoptSimplifier.compactMesh(idx)
  const pos = new Float32Array(used * 3)
  const nor = new Float32Array(used * 3)
  const tend = new Float32Array(used)
  for (let v = 0; v < remap.length; v++) {
    const to = remap[v]
    if (to === 0xffffffff) continue
    pos.set(solid.pos.subarray(v * 3, v * 3 + 3), to * 3)
    nor.set(solid.nor.subarray(v * 3, v * 3 + 3), to * 3)
    tend[to] = solid.tend[v]
  }
  return { pos, nor, tend, idx }
}

const DIRECTIONS: Vec3[] = Array.from({ length: 56 }, (_, i) => {
  const y = 1 - (2 * (i + 0.5)) / 56
  const r = Math.sqrt(1 - y * y)
  const a = i * 2.399963
  return [Math.cos(a) * r, y, Math.sin(a) * r]
})
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unit = (a: Vec3): Vec3 => {
  const l = Math.hypot(...a)
  return [a[0] / l, a[1] / l, a[2] / l]
}
const PX = 0.22

/** Olha a camada de muitas direções: quanto de luz chega a cada ponto e quantos pontos de cada peça aparecem. */
function survey(all: Part[], layer: Layer) {
  const list = all.filter((p) => p.in[layer])
  const seen = new Uint32Array(list.length)
  const light = list.map((p) => new Float32Array(p.pos.length / 3))
  const total = list.map((p) => new Float32Array(p.pos.length / 3))
  for (const d of DIRECTIONS) {
    const u = unit(cross(Math.abs(d[1]) > 0.99 ? [1, 0, 0] : [0, 1, 0], d))
    const v = cross(d, u)
    let x0 = 1e9
    let x1 = -1e9
    let y0 = 1e9
    let y1 = -1e9
    const projected = list.map((p) => {
      const q = new Float32Array(p.pos.length)
      for (let i = 0; i < p.pos.length; i += 3) {
        const x = p.pos[i]
        const y = p.pos[i + 1]
        const z = p.pos[i + 2]
        const a = (x * u[0] + y * u[1] + z * u[2]) / PX
        const b = (x * v[0] + y * v[1] + z * v[2]) / PX
        q[i] = a
        q[i + 1] = b
        q[i + 2] = x * d[0] + y * d[1] + z * d[2]
        if (a < x0) x0 = a
        if (a > x1) x1 = a
        if (b < y0) y0 = b
        if (b > y1) y1 = b
      }
      return q
    })
    const W = Math.ceil(x1 - x0) + 2
    const H = Math.ceil(y1 - y0) + 2
    const depth = new Float32Array(W * H).fill(-1e9)
    const owner = new Int32Array(W * H).fill(-1)
    list.forEach((p, n) => {
      const q = projected[n]
      const idx = p.idx
      for (let t = 0; t < idx.length; t += 3) {
        const a = idx[t] * 3
        const b = idx[t + 1] * 3
        const c = idx[t + 2] * 3
        const ax = q[a] - x0
        const ay = q[a + 1] - y0
        const bx = q[b] - x0
        const by = q[b + 1] - y0
        const cx = q[c] - x0
        const cy = q[c + 1] - y0
        const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay)
        if (!area) continue
        const mx = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5))
        const nx = Math.min(W - 1, Math.floor(Math.max(ax, bx, cx) - 0.5))
        const my = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5))
        const ny = Math.min(H - 1, Math.floor(Math.max(ay, by, cy) - 0.5))
        for (let y = my; y <= ny; y++)
          for (let x = mx; x <= nx; x++) {
            const l0 = ((bx - x - 0.5) * (cy - y - 0.5) - (cx - x - 0.5) * (by - y - 0.5)) / area
            const l1 = ((cx - x - 0.5) * (ay - y - 0.5) - (ax - x - 0.5) * (cy - y - 0.5)) / area
            const l2 = 1 - l0 - l1
            if (l0 < 0 || l1 < 0 || l2 < 0) continue
            const z = l0 * q[a + 2] + l1 * q[b + 2] + l2 * q[c + 2]
            const i = y * W + x
            if (z > depth[i]) {
              depth[i] = z
              owner[i] = n
            }
          }
      }
    })
    for (let i = 0; i < owner.length; i++) if (owner[i] >= 0) seen[owner[i]]++
    list.forEach((p, n) => {
      const q = projected[n]
      for (let k = 0; k < p.pos.length / 3; k++) {
        const w = p.nor[k * 3] * d[0] + p.nor[k * 3 + 1] * d[1] + p.nor[k * 3 + 2] * d[2]
        if (w <= 0.1) continue
        const x = Math.min(W - 1, Math.max(0, Math.floor(q[k * 3] - x0)))
        const y = Math.min(H - 1, Math.max(0, Math.floor(q[k * 3 + 1] - y0)))
        total[n][k] += w
        if (q[k * 3 + 2] >= depth[y * W + x] - 0.9) light[n][k] += w
      }
    })
  }
  list.forEach((p, n) => {
    p.seen[layer] = seen[n]
    p.ao[layer] = Float32Array.from(light[n], (v, k) => (total[n][k] ? v / total[n][k] : 0.6))
  })
  console.log(`sombra da camada ${layer}`)
}

export async function buildGeometry(atlas: Atlas): Promise<Geometry> {
  await MeshoptSimplifier.ready
  const coversRectus = rectusCover(atlas.muscles)
  const none = () => ({ seen: { sup: 0, deep: 0 }, ao: {} })

  const parts: Part[] = []
  for (const mesh of atlas.muscles) {
    const solid = simplify(solder(cutMesh(mesh, atlas.inHead, MUSCLE_MARGIN), true, coversRectus), 0.2)
    if (!solid) continue
    const fiber = fiberOf(mesh.name, mesh.pos, { seed: parts.length * 0.7 })
    parts.push({ ...solid, ...none(), muscle: idOf(mesh.name), kind: 0, fiber, in: { sup: true, deep: !removedInDeep(mesh.name) } })
  }
  for (const mesh of atlas.bones) {
    const solid = simplify(solder(cutMesh(mesh, atlas.inHead, BONE_MARGIN), false, coversRectus), 0.1)
    if (solid) parts.push({ ...solid, ...none(), muscle: 0, kind: 1, fiber: null, in: { sup: true, deep: true } })
  }
  const head: Part[] = atlas.head.map((p) => ({ ...p, ...none(), muscle: 0, in: { sup: true, deep: true } }))
  console.log(`corpo: ${parts.reduce((n, p) => n + p.idx.length / 3, 0)} triângulos`)

  const every = [...parts, ...head]
  for (const p of every)
    for (let v = 0; v < p.nor.length; v += 3) {
      const l = Math.hypot(p.nor[v], p.nor[v + 1], p.nor[v + 2]) || 1
      p.nor[v] /= l
      p.nor[v + 1] /= l
      p.nor[v + 2] /= l
    }
  for (const layer of LAYERS) survey(every, layer)
  // o que quase não aparece em nenhuma direção sai
  for (const p of parts) for (const layer of LAYERS) p.in[layer] = p.in[layer] && p.seen[layer] > 4
  for (const p of head) for (const layer of LAYERS) p.ao[layer] = p.ao[layer]!.map((v, k) => v * p.shade![k])
  const kept = parts.filter((p) => p.in.sup || p.in.deep)
  console.log(`visíveis: ${kept.length} de ${parts.length} peças`)

  const segments: Record<'both' | 'sup' | 'deep', Part[]> = {
    both: [...kept.filter((p) => p.in.sup && p.in.deep), ...head],
    sup: kept.filter((p) => p.in.sup && !p.in.deep),
    deep: kept.filter((p) => p.in.deep && !p.in.sup),
  }
  const ordered = Object.values(segments).flat()
  const V = ordered.reduce((n, p) => n + p.pos.length / 3, 0)
  const I = ordered.reduce((n, p) => n + p.idx.length, 0)
  const positions = new Float32Array(V * 3)
  const attributes = new Uint8Array(V * 4)
  const ao = new Uint8Array(V * 2)
  const indices = new Uint32Array(I)
  // a peça 0 é a sem fibra
  const pieces = [[0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0]]
  const ranges: Record<string, Range> = {}
  let v = 0
  let i = 0
  for (const [name, list] of Object.entries(segments)) {
    const start = i
    for (const p of list) {
      const piece = p.fiber ? pieces.push(p.fiber) - 1 : 0
      const count = p.pos.length / 3
      positions.set(p.pos, v * 3)
      for (let k = 0; k < count; k++) {
        attributes.set([p.muscle, Math.round(p.tend[k] * 255), piece & 255, p.kind | ((piece >> 8) << 4)], (v + k) * 4)
        ao[(v + k) * 2] = Math.round((p.ao.sup?.[k] ?? 0.6) * 255)
        ao[(v + k) * 2 + 1] = Math.round((p.ao.deep?.[k] ?? 0.6) * 255)
      }
      for (const q of p.idx) indices[i++] = q + v
      v += count
    }
    ranges[name] = [start, i - start]
  }

  const boxes: Geometry['boxes'] = {}
  const round = (n: number) => +n.toFixed(3)
  MUSCLE_IDS.forEach((id, n) => {
    const box: Box = { min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9] }
    for (const p of kept) {
      if (p.muscle !== n + 1) continue
      for (let k = 0; k < p.pos.length; k += 3)
        for (let a = 0; a < 3; a++) {
          box.min[a] = Math.min(box.min[a], round(p.pos[k + a]))
          box.max[a] = Math.max(box.max[a], round(p.pos[k + a]))
        }
    }
    if (box.min[0] <= box.max[0]) boxes[id] = box
  })
  console.log(`modelo: ${V} vértices, ${I / 3} triângulos, ${MUSCLE_IDS.length - Object.keys(boxes).length} músculos sem malha`)
  return { positions, attributes, ao, indices, ranges: ranges as Geometry['ranges'], pieces: pieces.flat(), boxes }
}
