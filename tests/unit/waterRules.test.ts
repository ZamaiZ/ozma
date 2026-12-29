import { expect, it } from 'vitest'
import { bottleFills, checkWater, dayGoal, formatLiters, formatVolume, WATER_DEFAULTS, waterTotal } from '../../src/features/day/domain/water'

it('as garrafas enchem em ordem, com no máximo uma além da meta', () => {
  expect(bottleFills(0, 4000, 1000)).toEqual([0, 0, 0, 0])
  expect(bottleFills(2100, 4000, 1000)).toEqual([1, 1, 0.1, 0])
  expect(bottleFills(4000, 4000, 1000)).toEqual([1, 1, 1, 1])
  expect(bottleFills(4500, 4000, 1000)).toEqual([1, 1, 1, 1, 0.5])
  expect(bottleFills(6000, 4000, 1000)).toEqual([1, 1, 1, 1, 1])
  expect(bottleFills(3700, 3500, 1000)).toEqual([1, 1, 1, 0.7])
})

it('soma e escreve os volumes em pt-BR', () => {
  expect(waterTotal([{ id: '1', ml: 1000, goalMl: 4000 }, { id: '2', ml: 100, goalMl: 4000 }])).toBe(1100)
  expect([formatLiters(2100), formatLiters(4000)]).toEqual(['2,1', '4'])
  expect([formatVolume(500), formatVolume(1000), formatVolume(1500)]).toEqual(['500 ml', '1 L', '1,5 L'])
})

it('confere os ajustes', () => {
  expect(checkWater(WATER_DEFAULTS)).toBeNull()
  expect(checkWater({ ...WATER_DEFAULTS, goalMl: 400 })).toBe('A meta vai de 0,5 a 10 litros.')
  expect(checkWater({ ...WATER_DEFAULTS, goalMl: Number.NaN })).toBe('A meta vai de 0,5 a 10 litros.')
  expect(checkWater({ ...WATER_DEFAULTS, bottleMl: 100 })).toBe('A garrafa vai de 200 a 2000 ml.')
  expect(checkWater({ ...WATER_DEFAULTS, sipMl: 10 })).toBe('O gole vai de 20 a 500 ml.')
  expect(checkWater({ goalMl: 10000, bottleMl: 500, sipMl: 100 })).toBe('Use no máximo 12 garrafas: aumente a garrafa ou baixe a meta.')
})

it('hoje vale a meta atual; dia passado, a do último lançamento', () => {
  const view = { day: '2026-12-27', logs: [{ id: '1', ml: 1000, goalMl: 3000 }], settings: WATER_DEFAULTS }
  expect([dayGoal(view, true), dayGoal(view, false), dayGoal({ ...view, logs: [] }, false)]).toEqual([4000, 3000, 4000])
})
