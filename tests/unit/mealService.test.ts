import { expect, it } from 'vitest'
import { DayError } from '../../src/features/day/application/ports'
import { createMealService } from '../../src/features/nutrition/application/mealService'
import { BASE_MENU } from '../../src/features/nutrition/domain/baseMenu'
import { chosen, offLog, suggestion } from '../../src/features/nutrition/domain/meals'
import { memoryMeals } from './mealFakes'

const now = () => new Date('2026-12-28T15:00:00Z')
const TODAY = '2026-12-28'
const make = (seed: Parameters<typeof memoryMeals>[0] = {}) => {
  const memory = memoryMeals(seed)
  return { ...memory, service: createMealService(memory.repo, BASE_MENU, now) }
}
const lunch = (eatenAt: string | null) => chosen(BASE_MENU, 'lunch', suggestion(BASE_MENU, TODAY, 'lunch'), eatenAt)

it('a primeira leitura grava o cardápio; a segunda não grava de novo', async () => {
  const { service, db } = make()
  expect(await service.read(TODAY)).toEqual({ day: TODAY, menu: BASE_MENU, logs: [] })
  await service.read(TODAY)
  expect(db.menuSaves).toBe(1)
})

it('uma versão antiga do cardápio é substituída; a atual fica', async () => {
  const old = make({ menu: { ...BASE_MENU, version: 0 } })
  expect((await old.service.read(TODAY)).menu.version).toBe(1)
  expect(old.db.menuSaves).toBe(1)
  const mine = { ...BASE_MENU, goals: { kcal: 2000, protein: 160 } }
  const kept = make({ menu: mine })
  expect((await kept.service.read(TODAY)).menu).toEqual(mine)
  expect(kept.db.menuSaves).toBe(0)
})

it('só hoje e ontem aceitam gravação', async () => {
  const { service, db } = make()
  const refused = new DayError('Só dá para editar hoje e ontem.')
  await expect(service.save('2026-12-26', lunch(null))).rejects.toEqual(refused)
  await expect(service.remove('2026-12-29', 'lunch')).rejects.toEqual(refused)
  await expect(service.reset('2026-12-26')).rejects.toEqual(refused)
  await service.save('2026-12-27', lunch(null))
  expect(db.logs.map((l) => l.day)).toEqual(['2026-12-27'])
  await service.remove('2026-12-27', 'lunch')
  expect(db.logs).toEqual([])
})

it('"comi fora" inválido é recusado antes de ir ao banco', async () => {
  const { service, db } = make()
  await expect(service.save(TODAY, offLog('lunch', { name: ' ', kcal: null, protein: null }, now().toISOString()))).rejects.toEqual(new DayError('Diga o que foi.'))
  expect(db.logs).toEqual([])
})

it('"Voltar às sugestões" mantém o que foi comido', async () => {
  const eaten = { ...lunch(now().toISOString()), day: TODAY }
  const swapped = { ...chosen(BASE_MENU, 'dinner', { kind: 'quick' }, null), day: TODAY }
  const other = { ...swapped, day: '2026-12-27' }
  const { service, db } = make({ logs: [eaten, swapped, other] })
  await service.reset(TODAY)
  expect(db.logs.map((l) => [l.day, l.slot])).toEqual([
    [TODAY, 'lunch'],
    ['2026-12-27', 'dinner'],
  ])
})

it('o dia de "hoje" vira às 04:00', () => {
  const { service } = make()
  expect([service.dayOf('today'), service.dayOf('yesterday')]).toEqual([TODAY, '2026-12-27'])
  expect(service.instant()).toBe('2026-12-28T15:00:00.000Z')
})
