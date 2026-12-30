// @vitest-environment node
import { expect, it } from 'vitest'
import { gestures } from '../../src/shared/lib/body3d/gesture'

const touch = (id: number, x: number, y: number, time: number) => ({ id, x, y, time, mouse: false })

it('toque curto escolhe no ponto onde o dedo desceu', () => {
  const g = gestures()
  g.down(touch(1, 10, 10, 0))
  expect(g.up(touch(1, 12, 11, 100), false)).toEqual([{ type: 'tap', x: 10, y: 10 }])
})

it('dedo gira só na horizontal; mouse também inclina', () => {
  const g = gestures()
  g.down(touch(1, 0, 0, 0))
  expect(g.move(touch(1, 30, 20, 16))).toEqual([{ type: 'rotate', dx: 30, dy: 0 }])
  const m = gestures()
  m.down({ ...touch(1, 0, 0, 0), mouse: true })
  expect(m.move({ ...touch(1, 20, 30, 16), mouse: true })).toEqual([{ type: 'rotate', dx: 20, dy: 30 }])
})

it('dedo na vertical é da página: não gira, nem com desvio para o lado, nem deixa embalo', () => {
  const g = gestures()
  g.down(touch(1, 0, 0, 0))
  expect(g.move(touch(1, 6, 15, 16))).toEqual([])
  expect(g.move(touch(1, 40, 20, 32))).toEqual([])
  expect(g.up(touch(1, 40, 20, 40), false)).toEqual([])
})

it('tremido menor que o toque não gira, com dedo nem com mouse', () => {
  const g = gestures()
  g.down(touch(1, 0, 0, 0))
  expect(g.move(touch(1, 3, 2, 16))).toEqual([])
  expect(g.up(touch(1, 3, 2, 40), false)).toEqual([{ type: 'tap', x: 0, y: 0 }])
  const m = gestures()
  m.down({ ...touch(1, 0, 0, 0), mouse: true })
  expect(m.move({ ...touch(1, 3, 2, 16), mouse: true })).toEqual([])
})

it('quando a página assume a rolagem, nada é escolhido nem continua girando', () => {
  const g = gestures()
  g.down(touch(1, 0, 0, 0))
  expect(g.up(touch(1, 0, 3, 40), true)).toEqual([])
})

it('dois dedos movem e aproximam, e não viram toque ao soltar', () => {
  const g = gestures()
  g.down(touch(1, 100, 100, 0))
  g.down(touch(2, 200, 100, 0))
  expect(g.move(touch(2, 300, 100, 16))).toEqual([
    { type: 'pan', dx: 50, dy: 0 },
    { type: 'zoom', factor: 2, x: 200, y: 100 },
  ])
  expect(g.up(touch(2, 300, 100, 50), false)).toEqual([])
  expect(g.up(touch(1, 100, 100, 60), false)).toEqual([])
})

it('soltar em movimento deixa o embalo', () => {
  const g = gestures()
  g.down(touch(1, 0, 0, 0))
  g.move(touch(1, 30, 0, 500))
  expect(g.up(touch(1, 30, 0, 520), false)).toEqual([{ type: 'spin', dx: 30 }])
})
