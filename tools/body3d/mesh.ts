/** Malha indexada: soldar, contornos abertos, subdivisão de Loop e normais. */

export type Indexed = { pos: number[]; idx: number[] }

export type Edge = { a: number; b: number; opp: number[] }

/** Junta os vértices de triângulos soltos que caem no mesmo ponto. */
export function weld(soup: ArrayLike<number>, keyScale = 500): Indexed {
  const seen = new Map<string, number>()
  const pos: number[] = []
  const idx: number[] = []
  for (let t = 0; t < soup.length; t += 9) {
    const face: number[] = []
    for (let k = 0; k < 3; k++) {
      const q = t + k * 3
      const key = `${Math.round(soup[q] * keyScale)},${Math.round(soup[q + 1] * keyScale)},${Math.round(soup[q + 2] * keyScale)}`
      let v = seen.get(key)
      if (v === undefined) {
        v = pos.length / 3
        seen.set(key, v)
        pos.push(soup[q], soup[q + 1], soup[q + 2])
      }
      face.push(v)
    }
    if (face[0] !== face[1] && face[1] !== face[2] && face[0] !== face[2]) idx.push(...face)
  }
  return { pos, idx }
}

const key = (a: number, b: number) => (a < b ? a * 1e7 + b : b * 1e7 + a)

export function edgesOf({ idx }: Pick<Indexed, 'idx'>): Map<number, Edge> {
  const map = new Map<number, Edge>()
  for (let t = 0; t < idx.length; t += 3)
    for (let k = 0; k < 3; k++) {
      const a = idx[t + k]
      const b = idx[t + ((k + 1) % 3)]
      const c = idx[t + ((k + 2) % 3)]
      const found = map.get(key(a, b))
      if (found) found.opp.push(c)
      else map.set(key(a, b), { a, b, opp: [c] })
    }
  return map
}

/** Os contornos abertos, cada um como uma volta de vértices. */
export function loops(mesh: Indexed): number[][] {
  const next = new Map<number, number>()
  for (const e of edgesOf(mesh).values()) if (e.opp.length === 1) next.set(e.a, e.b)
  const out: number[][] = []
  const done = new Set<number>()
  for (const start of next.keys()) {
    if (done.has(start)) continue
    const loop: number[] = []
    for (let v: number | undefined = start; v !== undefined && !done.has(v); v = next.get(v)) {
      done.add(v)
      loop.push(v)
    }
    out.push(loop)
  }
  return out
}

export function subdivide(mesh: Indexed): Indexed {
  const { pos, idx } = mesh
  const edges = edgesOf(mesh)
  const V = pos.length / 3
  const out = pos.slice()
  const border: number[][] = Array.from({ length: V }, () => [])
  const around = Array.from({ length: V }, () => new Set<number>())
  for (const e of edges.values()) {
    around[e.a].add(e.b)
    around[e.b].add(e.a)
    if (e.opp.length === 1) {
      border[e.a].push(e.b)
      border[e.b].push(e.a)
    }
  }
  for (let v = 0; v < V; v++) {
    const n = around[v].size
    if (!n) continue
    if (border[v].length) {
      if (border[v].length === 2)
        for (let a = 0; a < 3; a++) out[v * 3 + a] = 0.75 * pos[v * 3 + a] + 0.125 * (pos[border[v][0] * 3 + a] + pos[border[v][1] * 3 + a])
      continue
    }
    const beta = n === 3 ? 3 / 16 : 3 / (8 * n)
    for (let a = 0; a < 3; a++) {
      let sum = 0
      for (const o of around[v]) sum += pos[o * 3 + a]
      out[v * 3 + a] = (1 - n * beta) * pos[v * 3 + a] + beta * sum
    }
  }
  const mid = new Map<number, number>()
  for (const [k, e] of edges) {
    mid.set(k, out.length / 3)
    for (let a = 0; a < 3; a++)
      out.push(
        e.opp.length === 2
          ? 0.375 * (pos[e.a * 3 + a] + pos[e.b * 3 + a]) + 0.125 * (pos[e.opp[0] * 3 + a] + pos[e.opp[1] * 3 + a])
          : 0.5 * (pos[e.a * 3 + a] + pos[e.b * 3 + a]),
      )
  }
  const faces: number[] = []
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [idx[t], idx[t + 1], idx[t + 2]]
    const ab = mid.get(key(a, b))!
    const bc = mid.get(key(b, c))!
    const ca = mid.get(key(c, a))!
    faces.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca)
  }
  return { pos: out, idx: faces }
}

export function normals({ pos, idx }: Indexed): Float32Array {
  const nor = new Float32Array(pos.length)
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [idx[t] * 3, idx[t + 1] * 3, idx[t + 2] * 3]
    const u = [0, 1, 2].map((k) => pos[b + k] - pos[a + k])
    const v = [0, 1, 2].map((k) => pos[c + k] - pos[a + k])
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
    for (const q of [a, b, c]) for (let k = 0; k < 3; k++) nor[q + k] += n[k]
  }
  for (let q = 0; q < nor.length; q += 3) {
    const l = Math.hypot(nor[q], nor[q + 1], nor[q + 2]) || 1
    nor[q] /= l
    nor[q + 1] /= l
    nor[q + 2] /= l
  }
  return nor
}
