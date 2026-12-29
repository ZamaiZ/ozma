import { expect, it } from 'vitest'
import { createSleepService } from '../../src/features/day/application/sleepService'
import { nightTimes } from '../../src/features/day/domain/sleep'
import { memorySleep } from './dayFakes'

const TODAY = '2026-12-28'
/** Um instante em São Paulo (UTC-3). */
const at = (time: string, day = TODAY) => new Date(`${day}T${time}:00-03:00`)
const night = (date: string, slept: string, woke: string, id = 'n0') => ({ id, ...nightTimes(date, slept, woke) })

function make(seed: Parameters<typeof memorySleep>[0] = {}, start = at('07:00')) {
  const memory = memorySleep(seed)
  const clock = { now: start }
  return { ...memory, clock, service: createSleepService(memory.repo, () => clock.now) }
}

it('dormir e acordar fecham uma noite; o Desfazer reabre', async () => {
  const { service, db, clock } = make({}, at('21:12', '2026-12-27'))
  await service.sleep()
  clock.now = at('05:05')
  const woke = await service.wake()
  expect(woke?.minutes).toBe(473)
  expect(db.nights).toHaveLength(1)
  await woke!.undo()
  expect(db.nights).toMatchObject([{ wokeAt: null }])
})

it('dormir duas vezes deixa uma noite só; o Desfazer volta ao primeiro horário', async () => {
  const { service, db, clock } = make({}, at('21:00'))
  const first = await service.sleep()
  clock.now = at('22:00')
  const second = await service.sleep()
  expect(db.nights.map((n) => n.sleptAt)).toEqual([at('22:00').toISOString()])
  await second()
  expect(db.nights.map((n) => n.sleptAt)).toEqual([at('21:00').toISOString()])
  await first()
  expect(db.nights).toEqual([])
})

it('acordar sem ter dormido não grava', async () => {
  const { service, db } = make()
  expect(await service.wake()).toBeNull()
  expect(db.nights).toEqual([])
})

it('"Fui dormir" vencido não fecha e é substituído', async () => {
  const { service, db, clock } = make({}, at('08:00', '2026-12-27'))
  await service.sleep()
  clock.now = at('03:00')
  expect(await service.wake()).toBeNull()
  clock.now = at('21:00')
  await service.sleep()
  expect(db.nights).toMatchObject([{ sleptAt: at('21:00').toISOString(), wokeAt: null }])
  expect(db.nights).toHaveLength(1)
})

it('a segunda noite na mesma data é descartada', async () => {
  const original = night(TODAY, '21:00', '05:00')
  const { service, db, clock } = make({ nights: [original] }, at('05:30'))
  await service.sleep()
  clock.now = at('06:30')
  await expect(service.wake()).rejects.toThrow('A noite de hoje já estava registrada. O "Fui dormir" foi descartado.')
  expect(db.nights).toEqual([original])
})

it('menos de um minuto não fecha a noite', async () => {
  const { service, db } = make()
  await service.sleep()
  await expect(service.wake()).rejects.toThrow('Uma noite dura pelo menos 1 minuto.')
  expect(db.nights).toMatchObject([{ wokeAt: null }])
})

it('horários impossíveis e dias antigos não gravam', async () => {
  const { service, db } = make()
  await expect(service.saveNight(TODAY, '07:00', '07:00')).rejects.toThrow('Uma noite dura de 1 minuto a 18 horas.')
  await expect(service.saveNight(TODAY, '21:00', '23:00')).rejects.toThrow('Essa hora ainda não chegou.')
  await expect(service.saveNight(TODAY, '', '05:00')).rejects.toThrow('Preencha os dois horários.')
  await expect(service.saveNight('2026-12-26', '21:00', '05:00')).rejects.toThrow('Só dá para editar hoje e ontem.')
  expect(db.nights).toEqual([])
})

it('salvar a noite corrige a que existe ou fecha a que está em aberto', async () => {
  const { service, db, clock } = make({}, at('21:00', '2026-12-27'))
  await service.sleep()
  clock.now = at('07:00')
  await service.saveNight(TODAY, '21:30', '05:00')
  expect(db.nights).toMatchObject([nightTimes(TODAY, '21:30', '05:00')])
  await service.saveNight(TODAY, '21:30', '05:35')
  expect(db.nights).toMatchObject([nightTimes(TODAY, '21:30', '05:35')])
  expect(db.nights).toHaveLength(1)
})

it('corrige o horário de quem ainda está dormindo', async () => {
  const { service, db, clock } = make({}, at('22:00'))
  await service.sleep()
  clock.now = at('23:00')
  await service.saveOpen('21:15')
  expect(db.nights).toMatchObject([{ sleptAt: at('21:15').toISOString(), wokeAt: null }])
  await expect(service.saveOpen('23:30')).rejects.toThrow('Uma noite dura de 1 minuto a 18 horas.')
})

it('lê hoje e ontem; ontem não mostra noite em aberto', async () => {
  const open = { id: 'o', sleptAt: at('21:00').toISOString(), wokeAt: null }
  const yesterday = night('2026-12-27', '21:00', '05:00', 'a')
  const { service } = make({ nights: [yesterday, open], targets: { sleep: '21:00', wake: '05:00' } }, at('22:00'))
  expect(await service.read(TODAY)).toEqual({ day: TODAY, night: null, open, action: 'wake', targets: { sleep: '21:00', wake: '05:00' } })
  expect(await service.read('2026-12-27')).toMatchObject({ day: '2026-12-27', night: yesterday, open: null })
})

it('salva os horários alvo', async () => {
  const { service, db } = make()
  await service.saveTargets({ sleep: '21:00', wake: null })
  expect(db.targets).toEqual({ sleep: '21:00', wake: null })
})
