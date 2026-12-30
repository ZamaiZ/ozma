/** Lê um FBX do atlas e devolve as malhas em coordenadas do mundo, em triângulos soltos. */
import { readFileSync } from 'node:fs'

export type Mesh = {
  name: string
  materials: string[]
  groups: { start: number; count: number; material: string }[]
  pos: Float32Array
  nor: Float32Array
  /** Um valor por canto que escurece a luz (os sulcos do rosto). */
  shade?: Float32Array
}

export async function load(path: string): Promise<Mesh[]> {
  // o FBXLoader espera um navegador
  const globals = globalThis as Record<string, unknown>
  globals.self ??= globalThis
  globals.window ??= globalThis
  const THREE = await import('three')
  const { FBXLoader } = await import('three/examples/jsm/loaders/FBXLoader.js')

  const file = readFileSync(path)
  const root = new FBXLoader().parse(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength), '')
  root.updateMatrixWorld(true)

  const meshes: Mesh[] = []
  const v = new THREE.Vector3()
  root.traverse((o: any) => {
    if (!o.isMesh) return
    const geometry = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry
    const src = geometry.getAttribute('position')
    const srcNormal = geometry.getAttribute('normal')
    const pos = new Float32Array(src.count * 3)
    const nor = new Float32Array(src.count * 3)
    const normalMatrix = new THREE.Matrix3().getNormalMatrix(o.matrixWorld)
    for (let i = 0; i < src.count; i++) {
      v.fromBufferAttribute(src, i).applyMatrix4(o.matrixWorld)
      pos.set([v.x, v.y, v.z], i * 3)
      if (srcNormal) {
        v.fromBufferAttribute(srcNormal, i).applyMatrix3(normalMatrix).normalize()
        nor.set([v.x, v.y, v.z], i * 3)
      }
    }
    const materials: string[] = [].concat(o.material).map((m: any) => m?.name ?? '')
    const groups = o.geometry.groups.map((g: any) => ({ start: g.start, count: g.count, material: materials[g.materialIndex] ?? '' }))
    meshes.push({ name: o.name, materials, groups, pos, nor })
  })
  return meshes
}
