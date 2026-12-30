import { expect, it } from 'vitest'
import { defaultTarget, GROUPS, muscle, MUSCLE_IDS, MUSCLES, musclesOf } from '../../src/shared/lib/muscles'

it('são 42 músculos em 9 grupos, sem repetição', () => {
  expect(MUSCLE_IDS).toHaveLength(42)
  expect(new Set(MUSCLE_IDS).size).toBe(42)
  expect(MUSCLES.map((m) => m.id)).toEqual([...MUSCLE_IDS])
  expect(GROUPS.map((g) => musclesOf(g.id).length)).toEqual([5, 8, 4, 3, 4, 4, 4, 9, 1])
  expect(MUSCLE_IDS[0]).toBe('latissimo')
  expect(MUSCLE_IDS[41]).toBe('cervical')
  expect(muscle('braquiorradial').group).toBe('antebraco')
})

it('só os 17 principais começam com meta de 10 a 20', () => {
  expect(MUSCLE_IDS.filter((id) => defaultTarget(id))).toHaveLength(17)
  expect(defaultTarget('reto_abdominal')).toEqual({ min: 10, max: 20 })
  expect(defaultTarget('manguito')).toBeNull()
})
