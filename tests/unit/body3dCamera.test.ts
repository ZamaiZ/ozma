// @vitest-environment node
import { expect, it } from 'vitest'
import { facingOf, framing, home, pan, rotate, yawToward, zoomAt } from '../../src/shared/lib/body3d/camera'
import type { Vec3 } from '../../src/shared/lib/body3d/types'

const body = { min: [-40, 0, -15] as Vec3, max: [40, 170, 15] as Vec3 }
const chest = { min: [-10, 100, 0] as Vec3, max: [10, 130, 5] as Vec3 }
const stage = { width: 360, height: 500 }

it('enquadra o músculo e, com a folha aberta, sobe para a parte visível', () => {
  const open = framing(body, [chest], stage)
  expect(open.zoom).toBeCloseTo(4.365, 2)
  expect([open.x, open.y, open.z]).toEqual([0, 115, 2.5])
  const covered = framing(body, [chest], stage, 0.45)
  expect(covered.zoom).toBeCloseTo(1.964, 2)
  expect(covered.y).toBeCloseTo(90.25, 1)
})

it('sem músculo ou sem tamanho, é o corpo todo', () => {
  const whole = { x: 0, y: 85, z: 0, zoom: 1 }
  expect(framing(body, [], stage)).toEqual(whole)
  expect(framing(body, [chest], { width: 0, height: 0 })).toEqual(whole)
})

it('vira pelo caminho curto e diz o lado', () => {
  expect(yawToward(0, 'back')).toBeCloseTo(Math.PI)
  expect(yawToward(2 * Math.PI - 0.1, 'front')).toBeCloseTo(2 * Math.PI)
  expect([0, Math.PI, Math.PI / 2, -Math.PI / 2].map(facingOf)).toEqual(['front', 'back', 'side', 'side'])
})

it('aproximação, deslocamento e inclinação têm limite', () => {
  const start = home(body)
  expect(zoomAt(start, 100, { x: 180, y: 250 }, body, stage).zoom).toBe(7)
  expect(zoomAt(start, 0.1, { x: 180, y: 250 }, body, stage).zoom).toBe(1)
  expect(pan(start, 1e5, 1e5, body, stage)).toMatchObject({ x: -40, y: 170 })
  expect(rotate(start, 0, 1000).pitch).toBe(0.6)
})
