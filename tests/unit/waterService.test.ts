import { expect, it } from 'vitest'
import { createWaterService } from '../../src/features/day/application/waterService'
import { WATER_DEFAULTS } from '../../src/features/day/domain/water'
import { memoryWater } from './dayFakes'

const now = () => new Date('2026-12-28T15:00:00Z')
const log = { id: 'w1', ml: 1000, goalMl: 4000 }
const make = () => {
  const memory = memoryWater()
  return { ...memory, service: createWaterService(memory.repo, now) }
}

it('lê o dia com os padrões quando nada foi ajustado', async () => {
  const { service } = make()
  expect(await service.read('2026-12-28')).toEqual({ day: '2026-12-28', logs: [], settings: WATER_DEFAULTS })
})

it('grava hoje e ontem, e tira o lançamento', async () => {
  const { service, db } = make()
  await service.add('2026-12-27', log)
  expect(db.logs).toEqual([{ ...log, day: '2026-12-27' }])
  await service.remove('2026-12-27', 'w1')
  expect(db.logs).toEqual([])
})

it('recusa anteontem e quantidade fora da faixa, sem gravar', async () => {
  const { service, db } = make()
  await expect(service.add('2026-12-26', log)).rejects.toThrow('Só dá para editar hoje e ontem.')
  await expect(service.remove('2026-12-26', 'w1')).rejects.toThrow('Só dá para editar hoje e ontem.')
  for (const ml of [0, 5001]) await expect(service.add('2026-12-28', { ...log, ml })).rejects.toThrow('Quantidade inválida.')
  expect(db.logs).toEqual([])
})

it('só salva ajustes válidos', async () => {
  const { service, db } = make()
  await expect(service.saveSettings({ ...WATER_DEFAULTS, sipMl: 10 })).rejects.toThrow('O gole vai de 20 a 500 ml.')
  expect(db.settings).toEqual(WATER_DEFAULTS)
  await service.saveSettings({ goalMl: 3000, bottleMl: 500, sipMl: 50 })
  expect(db.settings).toEqual({ goalMl: 3000, bottleMl: 500, sipMl: 50 })
})
