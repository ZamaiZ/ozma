/** Modelo mínimo e visor falso para os testes do 3D: o jsdom não tem placa gráfica. */
import { vi } from 'vitest'
import type { Model } from '../../src/shared/lib/body3d/types'
import type { Engine } from '../../src/shared/ui/body3d/engine'
import type { Scene } from '../../src/shared/ui/body3d/renderer'

/** Um triângulo, com os limites de um corpo e a caixa do latíssimo. */
export const tiny = (): Model => ({
  min: [-40, 0, -15],
  max: [40, 170, 15],
  ranges: { both: [0, 3], sup: [3, 0], deep: [3, 0] },
  pieces: new Float32Array(12),
  boxes: { latissimo: { min: [-10, 100, 0], max: [10, 130, 5] } },
  positions: new Float32Array(9),
  normals: new Int8Array(12),
  attributes: new Uint8Array(12),
  ao: new Uint8Array(6),
  indices: new Uint32Array([0, 1, 2]),
})

/** Guarda as cenas pedidas; `pick` responde o que o teste quiser. */
export function fakeRenderer() {
  const scenes: Scene[] = []
  const renderer = {
    resize: vi.fn(),
    draw: vi.fn((scene: Scene) => void scenes.push(scene)),
    pick: vi.fn((_scene: Scene, _x: number, _y: number, _radius: number) => 0),
    dispose: vi.fn(),
  }
  return { renderer, last: () => scenes[scenes.length - 1] }
}

/** Um motor com WebGL2 de mentira: o modelo chega quando `load` disser. */
export function fake(load: () => Promise<Model> = async () => tiny()) {
  const { renderer } = fakeRenderer()
  return { supported: () => true, peek: () => null, load: vi.fn(load), create: vi.fn(() => renderer) } satisfies Engine
}
