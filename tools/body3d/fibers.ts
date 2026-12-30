/**
 * Direção das fibras de cada músculo: 12 números que o visor usa para desenhar as estrias.
 * Tipos (4º número): 0 sem fibra, 1 lâmina (riscos paralelos), 2 cilindro, 3 leque, 4 anel.
 */
import type { Vec3 } from '../../src/shared/lib/body3d/types.ts'

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unit = (a: Vec3): Vec3 => {
  const l = Math.hypot(...a) || 1
  return [a[0] / l, a[1] / l, a[2] / l]
}

/** Autovalores e autovetores de uma matriz simétrica 3×3, do maior para o menor. */
function eigen(m: number[][]): { value: number; axis: Vec3 }[] {
  const a = m.map((r) => r.slice())
  const v = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ]
  for (let sweep = 0; sweep < 30; sweep++)
    for (const [p, q] of [
      [0, 1],
      [0, 2],
      [1, 2],
    ]) {
      if (Math.abs(a[p][q]) < 1e-9) continue
      const t = 0.5 * Math.atan2(2 * a[p][q], a[q][q] - a[p][p])
      const c = Math.cos(t)
      const s = Math.sin(t)
      for (let k = 0; k < 3; k++) {
        const x = a[k][p]
        const y = a[k][q]
        a[k][p] = c * x - s * y
        a[k][q] = s * x + c * y
      }
      for (let k = 0; k < 3; k++) {
        const x = a[p][k]
        const y = a[q][k]
        a[p][k] = c * x - s * y
        a[q][k] = s * x + c * y
      }
      for (let k = 0; k < 3; k++) {
        const x = v[k][p]
        const y = v[k][q]
        v[k][p] = c * x - s * y
        v[k][q] = s * x + c * y
      }
    }
  return [0, 1, 2].map((i) => ({ value: a[i][i], axis: [v[0][i], v[1][i], v[2][i]] as Vec3 })).sort((x, y) => y.value - x.value)
}

/** Direção escolhida à mão onde o formato engana (`side` vira conforme o lado do corpo). */
const BY_HAND: [RegExp, (side: number) => Vec3][] = [
  [/Rectus_abdominis|Frontalis|Mentalis|Occipitalis/, () => [0, 1, 0]],
  [/External_abdominal_oblique/, (s) => [s * 0.6, 0.75, -0.2]],
  [/Internal_abdominal_oblique/, (s) => [-s * 0.6, 0.75, -0.2]],
  [/Transversus_abdominis|Risorius|Nasalis|Bucinator/, () => [1, 0, 0]],
  [/Epicranial/, () => [0, 0.3, 1]],
]

/** Leques: para onde as fibras convergem. */
const FANS: [RegExp, (side: number) => Vec3][] = [
  [/pectoralis_major/i, (s) => [s, 0.15, 0]],
  [/Latissimus/, (s) => [s, 1, 0]],
  [/trapezius/i, (s) => [s, 0.1, 0]],
  [/deltoid/i, () => [0, -1, 0]],
  [/Temporalis_muscle/, () => [0, -1, 0]],
  [/Gluteus_medius|Gluteus_minimus/, (s) => [s * 0.5, -1, 0]],
  [/Pectoralis_minor/, (s) => [s * 0.6, 1, 0]],
]

export type FiberOptions = { ring?: { center: Vec3; squash: number }; width?: number; seed?: number }

export function fiberOf(name: string, soup: ArrayLike<number>, { ring, width = 0.55, seed = 0 }: FiberOptions = {}): number[] {
  const c: Vec3 = [0, 0, 0]
  let total = 0
  const points: [Vec3, number][] = []
  for (let t = 0; t < soup.length; t += 9) {
    const p = [0, 1, 2].map((k) => [soup[t + k * 3], soup[t + k * 3 + 1], soup[t + k * 3 + 2]] as Vec3)
    const area = Math.hypot(...cross(sub(p[1], p[0]), sub(p[2], p[0]))) / 2
    const mid = [0, 1, 2].map((a) => (p[0][a] + p[1][a] + p[2][a]) / 3) as Vec3
    points.push([mid, area])
    total += area
    for (let a = 0; a < 3; a++) c[a] += mid[a] * area
  }
  if (!total) return [0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, seed]
  for (let a = 0; a < 3; a++) c[a] /= total
  if (ring) return [...ring.center, 4, ring.squash, 0, 0, width, 0, 0, 0, seed]

  const cov = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ]
  for (const [p, w] of points) {
    const d = sub(p, c)
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) cov[i][j] += (d[i] * d[j] * w) / total
  }
  const [e1, e2, e3] = eigen(cov)
  const side = Math.sign(c[0]) || 1

  const fan = FANS.find(([re]) => re.test(name))
  if (fan) {
    const dir = unit(fan[1](side))
    let apex = c
    let best = -1e9
    for (const [p] of points) {
      const v = dot(p, dir)
      if (v > best) {
        best = v
        apex = p
      }
    }
    const n = e3.axis
    const inward = sub(c, apex)
    const flat = dot(inward, n)
    const a = unit(sub(inward, [n[0] * flat, n[1] * flat, n[2] * flat]))
    const b = unit(cross(n, a))
    const R = points.reduce((s, [p, w]) => s + Math.hypot(dot(sub(p, apex), a), dot(sub(p, apex), b)) * w, 0) / total
    return [...apex, 3, ...a, R / width, ...b, seed]
  }

  const hand = BY_HAND.find(([re]) => re.test(name))
  if (!hand && e2.value / Math.max(e3.value, 1e-6) < 4 && e1.value / Math.max(e2.value, 1e-6) > 3) {
    const R =
      points.reduce((s, [p, w]) => {
        const d = sub(p, c)
        return s + Math.hypot(dot(d, e2.axis), dot(d, e3.axis)) * w
      }, 0) / total
    return [...c, 2, ...e2.axis, Math.max(5, Math.round((2 * Math.PI * R) / width)), ...e3.axis, seed]
  }

  const along = unit(hand ? hand[1](side) : e1.axis)
  let across = cross(along, e3.axis)
  if (Math.hypot(...across) < 0.2) across = cross(along, [0, 0, 1])
  return [...c, 1, ...unit(across), width, ...along, seed]
}
