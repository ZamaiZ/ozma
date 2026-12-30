/**
 * Junta os três modelos do atlas numa geometria só, de onde saem o modelo 3D e as imagens:
 * os músculos do corpo, os ossos e a cabeça nova. Onde a cabeça entra, o resto é cortado.
 */
import { MeshoptSimplifier } from 'three/examples/jsm/libs/meshopt_simplifier.module.js'
import { hidden, isBone } from '../body/atlas.ts'
import { load, type Mesh } from '../body/load.ts'
import { buildHead, FACE, type HeadPart } from './head.ts'

export type Atlas = {
  muscles: Mesh[]
  bones: Mesh[]
  head: HeadPart[]
  /** O ponto fica na região que a cabeça nova cobre. */
  inHead(x: number, y: number, z: number): boolean
}

/**
 * Quanto cada corte avança para dentro da cabeça. Nos músculos, o bastante para os do pescoço
 * terminarem na própria ponta, atrás da orelha: aparados antes, ficavam com a borda serrilhada.
 */
export const MUSCLE_MARGIN = 6
export const BONE_MARGIN = 1.2

/** Músculos de dentro da cabeça: ficam sob a superfície e não entram soltos. */
const INNER = /Corrugator|Levator_palpebrae|tarsus|rectus_muscle|oblique_muscle|tendinous_ring|Trochlea|pterygoid|glossus|pharyng|arytenoid|epiglott/i

const lowest = (m: Mesh) => {
  let v = 1e9
  for (let i = 1; i < m.pos.length; i += 3) v = Math.min(v, m.pos[i])
  return v
}

/** Tira os triângulos cujo centro (descido `margin`) cai na cabeça, mantendo os materiais. */
export function cutMesh(mesh: Mesh, inHead: Atlas['inHead'], margin: number): Mesh {
  const p = mesh.pos
  const kept: number[] = []
  /** Quantos triângulos ficaram antes de cada um. */
  const before = [0]
  for (let t = 0; t < p.length / 9; t++) {
    const o = t * 9
    const x = (p[o] + p[o + 3] + p[o + 6]) / 3
    const y = (p[o + 1] + p[o + 4] + p[o + 7]) / 3
    const z = (p[o + 2] + p[o + 5] + p[o + 8]) / 3
    if (!inHead(x, y - margin, z)) kept.push(t)
    before.push(kept.length)
  }
  const pick = (source: Float32Array) => {
    const out = new Float32Array(kept.length * 9)
    kept.forEach((t, n) => out.set(source.subarray(t * 9, t * 9 + 9), n * 9))
    return out
  }
  const groups = mesh.groups.flatMap((g) => {
    const start = before[g.start / 3]
    const count = before[(g.start + g.count) / 3] - start
    return count ? [{ start: start * 3, count: count * 3, material: g.material }] : []
  })
  return { ...mesh, groups, pos: pick(mesh.pos), nor: pick(mesh.nor) }
}

export async function assemble(paths: { muscular: string; skeletal: string; regions: string }): Promise<Atlas> {
  await MeshoptSimplifier.ready
  const all = (await load(paths.muscular)).filter((m) => !hidden(m))
  const muscles = all.filter((m) => !((FACE.test(m.name) || INNER.test(m.name)) && lowest(m) > 146))
  const bones = (await load(paths.skeletal)).filter(isBone)
  const head = buildHead({ skin: await load(paths.regions), muscles: all, simplifier: MeshoptSimplifier })
  console.log(`cabeça: ${head.parts.reduce((n, p) => n + p.idx.length / 3, 0)} triângulos, ${head.eyes} olhos`)

  const { mouth } = head
  const chin = mouth[1] - 4.2
  let back = 1e9
  for (const m of bones) for (let i = 0; i < m.pos.length; i += 3) if (m.pos[i + 1] > mouth[1]) back = Math.min(back, m.pos[i + 2])
  // o corte sobe do queixo para a nuca, acompanhando a base do crânio
  const cut = (z: number) => {
    const k = Math.min(1, Math.max(0, (mouth[2] - z) / (mouth[2] - back)))
    return chin + k * (mouth[1] + 2 - chin)
  }
  return { muscles, bones, head: head.parts, inHead: (x, y, z) => y > cut(z) && Math.abs(x) < 11 }
}
