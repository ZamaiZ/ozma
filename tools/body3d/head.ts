/** A cabeça: forma humana do atlas, pálpebras fechadas e só músculo por cima, com sulcos entre eles. */
import type { Vec3 } from '../../src/shared/lib/body3d/types.ts'
import type { Mesh } from '../body/load.ts'
import { fiberOf, type FiberOptions } from './fibers.ts'
import { edgesOf, loops, normals, subdivide, weld, type Indexed } from './mesh.ts'

/** Uma peça da cabeça. `kind`: 0 músculo, 2 orelha, 3 linha das pálpebras fechadas. */
export type HeadPart = {
  pos: Float32Array
  nor: Float32Array
  tend: Float32Array
  shade: number[]
  idx: Uint32Array
  kind: 0 | 2 | 3
  fiber: number[]
}

export type Head = { mouth: Vec3; eyes: number; parts: HeadPart[] }

type Simplifier = {
  simplify(indices: Uint32Array, positions: Float32Array, stride: number, target: number, error: number, flags: string[]): [Uint32Array, number]
}

/** Músculos mais fundos perdem para os de cima quando empatam. */
const DEEP_PENALTY: [RegExp, number][] = [
  [/Temporoparietalis/, 0.35],
  [/Epicranial/, 0.3],
  [/Deep_part_of_masseter|Levator_anguli/, 0.35],
  [/Bucinator/, 0.25],
]

export const FACE =
  /Frontalis|Occipitalis|Temporoparietalis|Epicranial|Temporalis_muscle|Procerus|rbicularis_ocul|Orbicularis_oris|Nasalis|Depressor_septi|Depressor_anguli|Depressor_labii|Levator_nasolabialis|Levator_labii|Levator_anguli|Zygomaticus|Risorius|Bucinator|Mentalis|masseter/

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/**
 * Alisa a divisa entre dois músculos: cada vértice com dois donos vai metade do caminho até o
 * meio dos seus dois vizinhos de divisa. Pontas e encontros de três ficam onde estão.
 */
export function smoothBoundary(pos: number[], links: Set<number>[], owners: Set<number>[], passes: number): void {
  const same = (a: number, b: number) => owners[b].size === 2 && [...owners[a]].every((l) => owners[b].has(l))
  const moves: [number, number, number][] = []
  for (let v = 0; v < owners.length; v++) {
    if (owners[v].size !== 2) continue
    const next = [...links[v]].filter((o) => same(v, o))
    if (next.length === 2) moves.push([v, next[0], next[1]])
  }
  for (let pass = 0; pass < passes; pass++) {
    const before = pos.slice()
    for (const [v, a, b] of moves)
      for (let k = 0; k < 3; k++) pos[v * 3 + k] = 0.5 * before[v * 3 + k] + 0.25 * (before[a * 3 + k] + before[b * 3 + k])
  }
}

/** Distância de um ponto a cada rótulo, numa grade de amostras das malhas. */
function cloud(meshes: { pos: ArrayLike<number> }[], step = 0.4) {
  const grid = new Map<number, number[]>()
  const id = (i: number, j: number, k: number) => ((i + 512) * 1024 + (j + 1024)) * 2048 + (k + 512)
  meshes.forEach(({ pos }, label) => {
    for (let t = 0; t < pos.length; t += 9)
      for (let a = 0; a <= 6; a++)
        for (let b = 0; b <= 6 - a; b++) {
          const u = a / 6
          const v = b / 6
          const w = 1 - u - v
          const p = [0, 1, 2].map((k) => u * pos[t + k] + v * pos[t + 3 + k] + w * pos[t + 6 + k])
          const cell = id(Math.floor(p[0] / step), Math.floor(p[1] / step), Math.floor(p[2] / step))
          let list = grid.get(cell)
          if (!list) grid.set(cell, (list = []))
          list.push(p[0], p[1], p[2], label)
        }
  })
  /** Menor distância de `p` a cada rótulo, até `reach`. */
  return (p: Vec3, reach: number): Map<number, number> => {
    const best = new Map<number, number>()
    const n = Math.ceil(reach / step)
    const c = p.map((v) => Math.floor(v / step))
    for (let i = -n; i <= n; i++)
      for (let j = -n; j <= n; j++)
        for (let k = -n; k <= n; k++) {
          const list = grid.get(id(c[0] + i, c[1] + j, c[2] + k))
          if (!list) continue
          for (let q = 0; q < list.length; q += 4) {
            const d = Math.hypot(list[q] - p[0], list[q + 1] - p[1], list[q + 2] - p[2])
            if (d <= reach && d < (best.get(list[q + 3]) ?? 1e9)) best.set(list[q + 3], d)
          }
        }
    return best
  }
}

/** Só a face de fora da pele (`Skin-in` é o avesso), com o sentido dos triângulos certo. */
function outer(m: Mesh): number[] {
  const out: number[] = []
  const p = m.pos
  for (const g of m.groups) {
    if (g.material === 'Skin-in') continue
    for (let t = g.start / 3; t < (g.start + g.count) / 3; t++) {
      const o = t * 9
      const u = [0, 1, 2].map((a) => p[o + 3 + a] - p[o + a])
      const v = [0, 1, 2].map((a) => p[o + 6 + a] - p[o + a])
      // o lado espelhado vem com os triângulos virados: a ordem dos cantos segue a normal do arquivo
      const turned =
        (u[1] * v[2] - u[2] * v[1]) * (m.nor[o] + m.nor[o + 3] + m.nor[o + 6]) +
          (u[2] * v[0] - u[0] * v[2]) * (m.nor[o + 1] + m.nor[o + 4] + m.nor[o + 7]) +
          (u[0] * v[1] - u[1] * v[0]) * (m.nor[o + 2] + m.nor[o + 5] + m.nor[o + 8]) <
        0
      for (const k of turned ? [0, 2, 1] : [0, 1, 2])
        for (let a = 0; a < 3; a++) out.push(a === 0 && Math.abs(p[o + k * 3]) < 0.06 ? 0 : p[o + k * 3 + a])
    }
  }
  return out
}

export function buildHead({ skin, muscles, simplifier }: { skin: Mesh[]; muscles: Mesh[]; simplifier: Simplifier }): Head {
  const regions = skin
    .filter((m) => m.materials[0] !== '__DEFAULT' && !/^Hairs|Eyelash|neck|Carotid_triangle|Muscular_triangle|Sternocleido|supraclavicular/i.test(m.name))
    .filter((m) => {
      for (let i = 1; i < m.pos.length; i += 3) if (m.pos[i] <= 146) return false
      return true
    })
  const soup: number[] = []
  for (const m of regions) for (const v of outer(m)) soup.push(v)
  let mesh = weld(soup, 50)

  // ---------- fecha os furos pequenos (topo, narinas, atrás das orelhas) ----------
  const eyeAt: Vec3[] = [
    [3, 159, 7.7],
    [-3, 159, 7.7],
  ]
  const centre = (m: Indexed, l: number[]) => [0, 1, 2].map((a) => l.reduce((s, v) => s + m.pos[v * 3 + a], 0) / l.length) as Vec3
  const extent = (m: Indexed, l: number[]) =>
    Math.max(...[0, 1, 2].map((a) => Math.max(...l.map((v) => m.pos[v * 3 + a])) - Math.min(...l.map((v) => m.pos[v * 3 + a]))))
  const isEye = (c: Vec3) => eyeAt.some((e) => Math.hypot(c[0] - e[0], c[1] - e[1], c[2] - e[2]) < 1.2)
  for (const l of loops(mesh)) {
    const c = centre(mesh, l)
    if (isEye(c) || extent(mesh, l) > 6.6 || l.length < 3) continue
    if (Math.abs(c[1] - 155) < 0.6 && c[2] > 9.5) {
      // narina entra um pouco
      c[1] += 0.3
      c[2] -= 0.35
    }
    const v = mesh.pos.length / 3
    mesh.pos.push(...c)
    for (let i = 0; i < l.length; i++) mesh.idx.push(l[(i + 1) % l.length], l[i], v)
  }
  mesh = subdivide(subdivide(mesh))

  // ---------- menos triângulos onde a superfície é plana; contornos travados ----------
  {
    const idx = Uint32Array.from(mesh.idx)
    const [small] = simplifier.simplify(idx, Float32Array.from(mesh.pos), 3, Math.floor((idx.length * 0.36) / 3) * 3, 0.004, ['LockBorder'])
    mesh = { pos: mesh.pos, idx: Array.from(small) }
  }

  // ---------- pálpebras fechadas e linha dos cílios ----------
  const lids: number[] = []
  const lashes: number[] = []
  const lines: { x0: number; x1: number; y: number; z: number; side: number }[] = []
  for (const l of loops(mesh)) {
    const c = centre(mesh, l)
    if (!isEye(c) || l.length < 20) continue
    const pts = l.map((v) => [mesh.pos[v * 3], mesh.pos[v * 3 + 1], mesh.pos[v * 3 + 2]] as Vec3)
    let lo = 0
    let hi = 0
    pts.forEach((p, i) => {
      if (p[0] < pts[lo][0]) lo = i
      if (p[0] > pts[hi][0]) hi = i
    })
    const arc = (from: number, to: number) => {
      const out: Vec3[] = []
      for (let i = from; ; i = (i + 1) % pts.length) {
        out.push(pts[i])
        if (i === to) return out
      }
    }
    const one = arc(lo, hi)
    const two = arc(hi, lo).reverse()
    const mean = (a: Vec3[]) => a.reduce((s, p) => s + p[1], 0) / a.length
    const [upper, lower] = mean(one) > mean(two) ? [one, two] : [two, one]
    /** A coordenada `k` do arco na altura `x`. */
    const at = (a: Vec3[], x: number, k: number) => {
      for (let i = 1; i < a.length; i++)
        if ((a[i - 1][0] - x) * (a[i][0] - x) <= 0) {
          const t = (x - a[i - 1][0]) / (a[i][0] - a[i - 1][0] || 1)
          return a[i - 1][k] + t * (a[i][k] - a[i - 1][k])
        }
      return a[x < a[0][0] ? 0 : a.length - 1][k]
    }
    const x0 = pts[lo][0]
    const x1 = pts[hi][0]
    const along = (x: number) => Math.min(1, Math.max(0, (x - x0) / (x1 - x0)))
    const closed = (x: number): Vec3 => {
      const dome = Math.sin(Math.PI * along(x))
      return [x, at(lower, x, 1) + (at(upper, x, 1) - at(lower, x, 1)) * 0.28, (at(upper, x, 2) + at(lower, x, 2)) / 2 + 0.34 * dome]
    }
    const S = 9
    for (const [edge, swell] of [
      [upper, 0.3],
      [lower, 0.12],
    ] as [Vec3[], number][]) {
      const rows = edge.map((p) =>
        Array.from({ length: S + 1 }, (_, s): Vec3 => {
          if (s === 0) return p
          const t = s / S
          const q = closed(p[0])
          const bump = swell * Math.sin(Math.PI * t) * Math.sin(Math.PI * along(p[0]))
          return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t + bump]
        }),
      )
      for (let i = 1; i < rows.length; i++)
        for (let s = 0; s < S; s++)
          for (const [a, b, d] of [
            [rows[i - 1][s], rows[i][s], rows[i - 1][s + 1]],
            [rows[i - 1][s + 1], rows[i][s], rows[i][s + 1]],
          ]) {
            const nz = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0])
            lids.push(...(nz >= 0 ? [a, b, d] : [a, d, b]).flat())
          }
    }
    const N = 24
    const rim = Array.from({ length: N + 1 }, (_, i): [Vec3, Vec3] => {
      const x = x0 + (x1 - x0) * (i / N)
      const q = closed(x)
      const w = 0.02 + 0.13 * Math.sin(Math.PI * (i / N)) ** 0.7
      return [
        [x, q[1] + 0.03, q[2] + 0.07],
        [x, q[1] - w, q[2] + 0.11],
      ]
    })
    for (let i = 1; i <= N; i++) lashes.push(...[rim[i - 1][0], rim[i - 1][1], rim[i][0], rim[i][0], rim[i - 1][1], rim[i][1]].flat())
    const middle = closed((x0 + x1) / 2)
    lines.push({ x0, x1, y: middle[1], z: middle[2], side: Math.sign(c[0]) })
  }
  // solda pele e pálpebras para a luz passar de uma à outra sem degrau
  {
    const all: number[] = []
    for (const v of mesh.idx) all.push(mesh.pos[v * 3], mesh.pos[v * 3 + 1], mesh.pos[v * 3 + 2])
    for (const v of lids) all.push(v)
    mesh = weld(all, 2000)
  }
  const V = mesh.pos.length / 3

  // ---------- que músculo fica embaixo de cada ponto ----------
  const face = muscles.filter((m) => (FACE.test(m.name) || /Mylohyoid|Anterior_belly_of_digastric/.test(m.name)) && !/Corrugator/.test(m.name))
  const groups: { name: string; pos: number[] }[] = [] // músculos da mesma peça (o anel da boca é um só)
  for (const m of face) {
    const name = /Orbicularis_oris|Nasalis|Procerus/.exec(m.name)?.[0] ?? m.name
    let g = groups.find((v) => v.name === name)
    if (!g) groups.push((g = { name, pos: [] }))
    for (const v of m.pos) g.pos.push(v)
  }
  const [FASCIA, EAR] = [groups.length, groups.length + 1]
  const near = cloud(groups)
  const ears = cloud(
    regions
      .filter((m) => /auric|helix|tragus|concha|scapha|eminentia|incisure|fossa_anti|triangular_fossa/i.test(m.name))
      .map((m) => ({ pos: outer(m) })),
  )
  const mouth = (() => {
    const g = groups.find((v) => v.name === 'Orbicularis_oris')!
    const s = [0, 0, 0]
    for (let i = 0; i < g.pos.length; i++) s[i % 3] += g.pos[i]
    return s.map((v) => v / (g.pos.length / 3)) as Vec3
  })()
  const eyeOf = (side: number) => lines.find((v) => v.side === side) ?? lines[0]
  const label = new Uint16Array(V)
  for (let v = 0; v < V; v++) {
    const p: Vec3 = [mesh.pos[v * 3], mesh.pos[v * 3 + 1], mesh.pos[v * 3 + 2]]
    if (Math.abs(p[0]) > 5.6 && ears(p, 0.2).size) label[v] = EAR
    else {
      // todo ponto do rosto é de um músculo; a fáscia só sobra se não houver nenhum por perto
      let best = FASCIA
      let score = 1e9
      let found = near(p, 1.2)
      if (!found.size) found = near(p, 3.2)
      for (const [g, d] of found) {
        const penalty = DEEP_PENALTY.find(([re]) => re.test(groups[g].name))?.[1] ?? 0
        if (d + penalty < score) {
          score = d + penalty
          best = g
        }
      }
      label[v] = best
    }
    // as pálpebras são o anel do olho
    for (const e of lines)
      if (p[0] > e.x0 - 0.1 && p[0] < e.x1 + 0.1 && Math.abs(p[1] - e.y) < 0.9 && p[2] > e.z - 1.1) {
        const g = groups.findIndex((m) => /Palpebral/.test(m.name) && Math.sign(m.pos[0]) === e.side)
        if (g >= 0) label[v] = g
      }
  }
  // divisas em curva: o peso de cada rótulo se espalha pela malha e a divisa fica onde dois empatam
  const around: number[][] = Array.from({ length: V }, () => [])
  for (const e of edgesOf(mesh).values()) {
    around[e.a].push(e.b)
    around[e.b].push(e.a)
  }
  let field = Array.from(label, (l) => new Map([[l as number, 1]]))
  for (let pass = 0; pass < 14; pass++)
    field = field.map((own, v) => {
      const sum = new Map(own)
      const share = 1 / (around[v].length + 1)
      for (const [l, w] of sum) sum.set(l, w * share)
      for (const o of around[v]) for (const [l, w] of field[o]) sum.set(l, (sum.get(l) ?? 0) + w * share)
      for (const [l, w] of sum) if (w < 0.01) sum.delete(l)
      return sum
    })
  for (let v = 0; v < V; v++) label[v] = [...field[v]].sort((a, b) => b[1] - a[1])[0][0]
  /** Onde a divisa cruza a aresta a–b (0 = em a). */
  const crossing = (a: number, b: number) => {
    const da = field[a].get(label[a])! - (field[a].get(label[b]) ?? 0)
    const db = field[b].get(label[b])! - (field[b].get(label[a]) ?? 0)
    return Math.min(0.85, Math.max(0.15, da / (da + db || 1)))
  }

  // ---------- corta os triângulos na divisa entre rótulos ----------
  const geo: Indexed = { pos: [], idx: [] }
  const places = new Map<string, number>()
  const made = new Map<string, number>()
  const out = { at: [] as number[], label: [] as number[], idx: [] as number[] }
  const vertex = (ids: number[], l: number) => {
    const sorted = ids.slice().sort((a, b) => a - b)
    const place = sorted.join('-')
    const k = sorted.length === 2 ? crossing(sorted[0], sorted[1]) : 0
    const weight = sorted.length === 2 ? [1 - k, k] : sorted.map(() => 1 / sorted.length)
    let g = places.get(place)
    if (g === undefined) {
      g = geo.pos.length / 3
      places.set(place, g)
      for (let a = 0; a < 3; a++) geo.pos.push(sorted.reduce((s, i, n) => s + mesh.pos[i * 3 + a] * weight[n], 0))
    }
    let v = made.get(`${place}:${l}`)
    if (v === undefined) {
      v = out.label.length
      made.set(`${place}:${l}`, v)
      out.at.push(g)
      out.label.push(l)
    }
    return v
  }
  const tri = (l: number, ...corners: number[][]) => {
    for (const ids of corners) out.idx.push(vertex(ids, l))
  }
  for (let t = 0; t < mesh.idx.length; t += 3) {
    let [a, b, c] = [mesh.idx[t], mesh.idx[t + 1], mesh.idx[t + 2]]
    if (label[a] === label[b] && label[b] === label[c]) tri(label[a], [a], [b], [c])
    else if (label[a] !== label[b] && label[b] !== label[c] && label[a] !== label[c]) {
      const g = [a, b, c]
      tri(label[a], [a], [a, b], g)
      tri(label[a], [a], g, [c, a])
      tri(label[b], [b], [b, c], g)
      tri(label[b], [b], g, [a, b])
      tri(label[c], [c], [c, a], g)
      tri(label[c], [c], g, [b, c])
    } else {
      // gira até `c` ser o diferente
      while (label[a] !== label[b]) [a, b, c] = [b, c, a]
      tri(label[a], [a], [b], [b, c])
      tri(label[a], [a], [b, c], [c, a])
      tri(label[c], [c, a], [b, c], [c])
    }
  }
  geo.idx = out.idx.map((v) => out.at[v])

  // ---------- sulco entre os músculos e volume no meio de cada um ----------
  const G = geo.pos.length / 3
  const owners = Array.from({ length: G }, () => new Set<number>())
  out.at.forEach((g, v) => owners[g].add(out.label[v]))
  const links = Array.from({ length: G }, () => new Set<number>())
  for (const e of edgesOf(geo).values()) {
    links[e.a].add(e.b)
    links[e.b].add(e.a)
  }
  smoothBoundary(geo.pos, links, owners, 6)

  const span = (a: number, b: number) =>
    Math.hypot(geo.pos[a * 3] - geo.pos[b * 3], geo.pos[a * 3 + 1] - geo.pos[b * 3 + 1], geo.pos[a * 3 + 2] - geo.pos[b * 3 + 2])
  /** Espalha pela malha a distância a partir de `front`, até `limit`. */
  const spread = (distance: Float32Array, front: number[], limit: number) => {
    while (front.length) {
      const next: number[] = []
      for (const g of front)
        for (const o of links[g]) {
          const d = distance[g] + span(g, o)
          if (d < distance[o] && d < limit) {
            distance[o] = d
            next.push(o)
          }
        }
      front = next
    }
  }
  const reach = new Float32Array(G).fill(9)
  const divides: number[] = []
  for (let g = 0; g < G; g++)
    if (owners[g].size > 1) {
      reach[g] = 0
      divides.push(g)
    }
  spread(reach, divides, 0.8)
  const before = normals(geo)
  for (let g = 0; g < G; g++) {
    if (owners[g].has(EAR)) continue
    const lift = -0.11 + 0.18 * smooth(0, 0.55, reach[g])
    for (let a = 0; a < 3; a++) geo.pos[g * 3 + a] += before[g * 3 + a] * lift
  }
  // a borda de baixo abre um pouco, para assentar sobre o pescoço
  const rim = new Float32Array(G).fill(9)
  const edge: number[] = []
  for (const e of edgesOf(geo).values())
    if (e.opp.length === 1)
      for (const g of [e.a, e.b])
        if (geo.pos[g * 3 + 1] < 157.5 && !owners[g].has(EAR) && rim[g] > 0) {
          rim[g] = 0
          edge.push(g)
        }
  spread(rim, edge, 1.2)
  for (let g = 0; g < G; g++)
    if (rim[g] < 1.2) {
      const over = 0.2 * (1 - rim[g] / 1.2)
      for (let a = 0; a < 3; a++) geo.pos[g * 3 + a] += before[g * 3 + a] * over
    }
  const nor = normals(geo)
  const shade = Array.from(reach, (d, g) => (owners[g].has(EAR) ? 1 : 0.7 + 0.3 * smooth(0, 0.4, d)))

  // ---------- peças (fibras) e partes no formato do resto do corpo ----------
  const fibers: { kind: 0 | 2; data: number[] }[] = groups.map((g, n) => {
    const side = Math.sign(g.pos[0])
    let ring: FiberOptions['ring']
    if (/Orbicularis_oris/.test(g.name)) ring = { center: [0, 153.35, mouth[2]], squash: 1.9 }
    else if (/rbicularis_ocul/.test(g.name)) {
      const e = eyeOf(side)
      ring = { center: [(e.x0 + e.x1) / 2, e.y + 0.15, e.z], squash: 1.6 }
    }
    return { kind: 0, data: fiberOf(g.name, g.pos, { ring, width: 0.34, seed: n * 1.7 }) }
  })
  fibers[FASCIA] = { kind: 0, data: [0, 162, 0, 1, 1, 0, 0, 0.5, 0, 0, 1, 3] }
  fibers[EAR] = { kind: 2, data: [0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0] }

  const parts: HeadPart[] = []
  for (let l = 0; l < fibers.length; l++) {
    const remap = new Map<number, number>()
    const part = { pos: [] as number[], nor: [] as number[], tend: [] as number[], shade: [] as number[], idx: [] as number[] }
    const tendon = l === FASCIA || (l < FASCIA && /Epicranial/.test(groups[l].name)) ? 1 : 0
    for (let t = 0; t < out.idx.length; t += 3) {
      if (out.label[out.idx[t]] !== l) continue
      for (let k = 0; k < 3; k++) {
        const v = out.idx[t + k]
        let to = remap.get(v)
        if (to === undefined) {
          to = part.tend.length
          remap.set(v, to)
          const g = out.at[v]
          part.pos.push(geo.pos[g * 3], geo.pos[g * 3 + 1], geo.pos[g * 3 + 2])
          part.nor.push(nor[g * 3], nor[g * 3 + 1], nor[g * 3 + 2])
          part.tend.push(tendon)
          part.shade.push(shade[g])
        }
        part.idx.push(to)
      }
    }
    if (part.idx.length)
      parts.push({
        pos: Float32Array.from(part.pos),
        nor: Float32Array.from(part.nor),
        tend: Float32Array.from(part.tend),
        shade: part.shade,
        idx: Uint32Array.from(part.idx),
        kind: fibers[l].kind,
        fiber: fibers[l].data,
      })
  }
  const lash = weld(lashes, 2000)
  const count = lash.pos.length / 3
  parts.push({
    pos: Float32Array.from(lash.pos),
    nor: Float32Array.from(lash.pos, (_, i) => (i % 3 === 2 ? 1 : 0)),
    tend: new Float32Array(count),
    shade: new Array<number>(count).fill(1),
    idx: Uint32Array.from(lash.idx),
    kind: 3,
    fiber: [0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0],
  })
  return { mouth, eyes: lines.length, parts }
}
