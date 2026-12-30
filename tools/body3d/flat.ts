/** A mesma geometria do modelo 3D, em triângulos soltos, para desenhar as imagens paradas. */
import type { Mesh } from '../body/load.ts'
import { BONE_MARGIN, cutMesh, MUSCLE_MARGIN, type Atlas } from './assemble.ts'
import type { HeadPart } from './head.ts'

/** A linha das pálpebras fechadas aparece por ser mais escura. */
const LASH = 0.5

export function flatHead(parts: HeadPart[]): Mesh[] {
  return parts.map((part, n) => {
    const corners = part.idx.length
    const pos = new Float32Array(corners * 3)
    const nor = new Float32Array(corners * 3)
    const shade = new Float32Array(corners)
    const dim = part.kind === 3 ? LASH : 1
    part.idx.forEach((v, k) => {
      pos.set(part.pos.subarray(v * 3, v * 3 + 3), k * 3)
      nor.set(part.nor.subarray(v * 3, v * 3 + 3), k * 3)
      shade[k] = part.shade[v] * dim
    })
    // o nome diz à pintura o que é tendão, sem casar com nenhum músculo de treino
    const tendon = part.tend[part.idx[0]] > 0.5
    return { name: `Face_${tendon ? 'tendon_' : ''}${n}`, materials: [], groups: [], pos, nor, shade }
  })
}

export function flatten(atlas: Atlas): { meshes: Mesh[]; bones: Mesh[] } {
  return {
    meshes: [...atlas.muscles.map((m) => cutMesh(m, atlas.inHead, MUSCLE_MARGIN)), ...flatHead(atlas.head)],
    bones: atlas.bones.map((m) => cutMesh(m, atlas.inHead, BONE_MARGIN)),
  }
}
