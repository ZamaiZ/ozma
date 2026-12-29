// @vitest-environment jsdom
import { createElement as h } from 'react'
import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest'
import { TodayBoard } from '../../src/features/day/presentation/TodayBoard'
// já carregada: na tela a folha chega sob demanda
import '../../src/features/day/presentation/SleepSheet'
import { nightTimes } from '../../src/features/day/domain/sleep'
import { item, memoryRepo, memorySleep, period } from './dayFakes'
import { button, buttons, click, field, mount, setupDom, text, type, unmount, wait } from './screen'

/** Um instante em São Paulo (UTC-3). */
const at = (time: string, day = '2026-12-28') => new Date(`${day}T${time}:00-03:00`)
let clock = at('07:00')

beforeAll(setupDom)
beforeEach(() => {
  clock = at('07:00')
})
afterEach(unmount)

const habits = () =>
  memoryRepo({ items: [item('a'), item('s'), item('r', { kind: 'reduce', title: 'Nome-Real', nickname: 'Apelido', block: null })], periods: [period('a', '2026-12-01')] })
const open = async (sleep = memorySleep(), memory = habits()) => {
  await mount(memory, h(TodayBoard), () => clock, { sleep })
  return sleep
}
const night = () => document.querySelector('.night')?.textContent
const labels = () => buttons().map((b) => b.textContent)

it('um toque para dormir e um para acordar, com a tela aberta desde ontem', async () => {
  clock = at('21:12', '2026-12-27')
  const sleep = await open()
  await click('Fui dormir')
  expect(night()).toContain('21:12')
  expect(night()).toContain('dormindo')
  clock = at('05:05')
  await click('Acordei')
  expect(night()).toContain('05:05')
  expect(night()).toContain('7 h 53')
  expect(text()).toContain('28 de dezembro')
  await click('Desfazer')
  expect(sleep.db.nights).toMatchObject([{ wokeAt: null }])
})

it('"Acordei" sem "Fui dormir" pede o horário, já com o alvo', async () => {
  const sleep = await open(memorySleep({ targets: { sleep: '21:00', wake: '05:00' } }))
  await click('Acordei')
  expect([field('Dormiu').value, field('Acordou').value]).toEqual(['21:00', '07:00'])
  await click('Salvar')
  expect(night()).toContain('10 h')
  expect(sleep.db.nights).toHaveLength(1)
})

it('tocar nas horas edita a noite', async () => {
  const sleep = await open(memorySleep({ nights: [{ id: 'n', ...nightTimes('2026-12-28', '21:12', '05:05') }] }))
  await click('Editar a noite')
  await type('Acordou', '05:35')
  await click('Salvar')
  expect(night()).toContain('8 h 23')
  expect(sleep.db.nights).toHaveLength(1)
})

it('corrige o horário de quem ainda está dormindo', async () => {
  clock = at('23:00')
  const sleep = await open(memorySleep({ nights: [{ id: 'o', sleptAt: at('22:00').toISOString(), wokeAt: null }] }))
  await click('Editar a noite')
  expect([field('Dormiu').value, field('Acordou').value]).toEqual(['22:00', ''])
  await type('Dormiu', '21:15')
  await click('Salvar')
  expect(sleep.db.nights).toMatchObject([{ sleptAt: at('21:15').toISOString(), wokeAt: null }])
})

it('definir horários', async () => {
  await open()
  await click('Definir horários')
  await type('Dormir às', '21:00')
  await type('Acordar às', '05:00')
  await click('Salvar')
  expect(text()).toContain('Dormir 21:00 · acordar 05:00')
})

it('em Ontem só dá para preencher e editar', async () => {
  const sleep = await open()
  await click('Ver ontem')
  expect(labels()).not.toContain('Fui dormir')
  expect(labels()).not.toContain('Acordei')
  await click('Preencher a noite')
  await type('Dormiu', '21:00')
  await type('Acordou', '05:00')
  await click('Salvar')
  expect(sleep.db.nights).toMatchObject([nightTimes('2026-12-27', '21:00', '05:00')])
  expect(night()).toContain('8 h')
})

it('horário impossível avisa e a folha continua aberta', async () => {
  const sleep = await open()
  await click('Acordei')
  await type('Dormiu', '21:00')
  await type('Acordou', '23:00')
  await click('Salvar')
  expect(text()).toContain('Essa hora ainda não chegou.')
  expect(document.querySelector('[role="dialog"]')).not.toBeNull()
  expect(sleep.db.nights).toEqual([])
})

it('se não gravar, volta e avisa', async () => {
  const sleep = memorySleep()
  sleep.repo.insert = async () => {
    throw new TypeError('Failed to fetch')
  }
  await open(sleep)
  await click('Fui dormir')
  await wait(200)
  expect(text()).toContain('Não foi possível salvar. Tente de novo.')
  expect(night()).toBeUndefined()
  expect(button('Fui dormir').disabled).toBe(false)
})

it('se o sono não carregar, o resto fica', async () => {
  const sleep = memorySleep()
  sleep.repo.openNight = async () => {
    throw new TypeError('Failed to fetch')
  }
  await open(sleep)
  expect(text()).toContain('Não foi possível carregar o sono.')
  expect(document.querySelector('.water')).not.toBeNull()
  expect(button('Hábito a')).toBeTruthy()
})

it('ordem dos cartões e nada de sono no primeiro acesso', async () => {
  await open()
  expect([...document.querySelectorAll('h2')].map((e) => e.textContent)).toEqual(['Essenciais', 'Água', 'Sono', 'Sugeridos', 'A reduzir'])
  unmount()
  await open(memorySleep(), memoryRepo())
  expect(document.querySelector('.sleep')).toBeNull()
})

const recorded = () => ({ id: 'n', ...nightTimes('2026-12-28', '21:12', '05:05') })

it('"Acordei" com a tela esquecida aberta não pega a noite de ontem', async () => {
  const sleep = await open(memorySleep({ nights: [recorded()], targets: { sleep: '21:00', wake: '05:00' } }))
  clock = at('06:30', '2026-12-29')
  await click('Acordei')
  expect([field('Dormiu').value, field('Acordou').value]).toEqual(['21:00', '06:30'])
  await click('Salvar')
  expect(sleep.db.nights).toHaveLength(2)
  expect(sleep.db.nights[0]).toEqual(recorded())
})

it('"Acordei" de madrugada registra a noite que termina hoje e deixa a anterior', async () => {
  clock = at('03:50', '2026-12-29')
  const sleep = await open(memorySleep({ nights: [recorded()], targets: { sleep: '21:00', wake: '05:00' } }))
  await click('Acordei')
  expect([field('Dormiu').value, field('Acordou').value]).toEqual(['21:00', '03:50'])
  await click('Salvar')
  expect(sleep.db.nights).toHaveLength(2)
  expect(sleep.db.nights[0]).toEqual(recorded())
})

it('fechar pela folha a noite em aberto não passa por cima da que já está registrada', async () => {
  clock = at('22:30')
  const sleeping = { id: 'o', sleptAt: at('21:00').toISOString(), wokeAt: null }
  const sleep = await open(memorySleep({ nights: [recorded(), sleeping] }))
  await click('Editar a noite')
  for (const woke of ['22:00', '05:00']) {
    await type('Acordou', woke)
    await click('Salvar')
    expect(sleep.db.nights).toEqual([recorded(), sleeping])
  }
  expect(text()).toContain('Já há uma noite registrada nessa data.')
})
