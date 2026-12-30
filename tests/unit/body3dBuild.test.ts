// @vitest-environment node
import { expect, it } from 'vitest'
import { idOf } from '../../tools/body/atlas'
import { cutMesh } from '../../tools/body3d/assemble'
import { flatHead } from '../../tools/body3d/flat'
import { smoothBoundary } from '../../tools/body3d/head'
import { loops, subdivide, weld } from '../../tools/body3d/mesh'

const square = [0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 0, 1, 1, 0, 0, 1, 0]

it('solda, acha o contorno aberto e subdivide', () => {
  const m = weld(square)
  expect([m.pos.length / 3, m.idx.length]).toEqual([4, 6])
  expect(loops(m).map((l) => l.length)).toEqual([4])
  expect(subdivide(m).idx).toHaveLength(24)
})

it('a divisa entre músculos perde o zigue-zague e as pontas ficam', () => {
  const pos = [0, 0, 0, 1, 1, 0, 2, 0, 0, 3, 1, 0, 4, 0, 0]
  const owners = Array.from({ length: 5 }, () => new Set([0, 1]))
  const links = [[1], [0, 2], [1, 3], [2, 4], [3]].map((l) => new Set(l))
  smoothBoundary(pos, links, owners, 6)
  expect([pos[0], pos[1], pos[12], pos[13]]).toEqual([0, 0, 4, 0])
  expect(Math.abs(pos[4] - pos[7])).toBeLessThan(0.2)
})

it('o corte da cabeça tira os triângulos de cima e mantém o material dos que ficam', () => {
  const mesh = {
    name: 'm',
    materials: ['Muscle', 'Tendon'],
    groups: [
      { start: 0, count: 3, material: 'Muscle' },
      { start: 3, count: 3, material: 'Tendon' },
    ],
    pos: new Float32Array([0, 170, 0, 1, 170, 0, 0, 171, 0, 0, 100, 0, 1, 100, 0, 0, 101, 0]),
    nor: new Float32Array(18).fill(1),
  }
  const cut = cutMesh(mesh, (_x, y) => y > 150, 0)
  expect(cut.pos).toHaveLength(9)
  expect(cut.pos[1]).toBe(100)
  expect(cut.groups).toEqual([{ start: 0, count: 3, material: 'Tendon' }])
})

it('a cabeça vira triângulos soltos para as imagens, sem virar músculo de treino', () => {
  const part = {
    pos: new Float32Array([0, 160, 0, 1, 160, 0, 0, 161, 0]),
    nor: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]),
    tend: new Float32Array([1, 1, 1]),
    shade: [1, 0.5, 1],
    idx: new Uint32Array([0, 1, 2]),
    kind: 0 as const,
    fiber: [],
  }
  const [mesh] = flatHead([part])
  expect(mesh.name).toMatch(/^Face_tendon_/)
  expect(idOf(mesh.name)).toBe(0)
  expect([...mesh.pos]).toEqual([...part.pos])
  expect([...mesh.shade!]).toEqual([1, 0.5, 1])
})
