// @vitest-environment jsdom
import { act, createElement as h } from 'react'
import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest'
import { TodayBoard } from '../../src/features/day/presentation/TodayBoard'
// já carregada: na tela a folha chega sob demanda
import '../../src/features/day/presentation/WaterSheet'
import { item, memoryRepo, memoryWater, period } from './dayFakes'
import { button, buttons, click, mount, setupDom, text, type, unmount, wait } from './screen'

const TODAY = '2026-12-28'
let clock = new Date('2026-12-28T15:00:00Z')

beforeAll(setupDom)
beforeEach(() => {
  clock = new Date('2026-12-28T15:00:00Z')
})
afterEach(unmount)

const habits = () => memoryRepo({ items: [item('a')], periods: [period('a', '2026-12-01')] })
const open = async (water = memoryWater(), memory = habits()) => {
  await mount(memory, h(TodayBoard), () => clock, { water })
  return water
}
const logged = (ml: number) => memoryWater({ logs: [{ id: 'l1', day: TODAY, ml, goalMl: 4000 }] })
const total = () => document.querySelector('.water-total')?.textContent
const bottles = () => document.querySelectorAll('.bottle').length
const deferred = () => {
  let release!: () => void
  const promise = new Promise<void>((r) => (release = r))
  return { promise, release }
}
const slowWater = () => {
  const water = memoryWater()
  const slow = deferred()
  const add = water.repo.add
  water.repo.add = async (log) => (await slow.promise, add(log))
  return { water, slow }
}

it('um toque na garrafa soma 1 L e o Desfazer tira', async () => {
  const water = await open()
  expect(total()).toBe('0 de 4 L')
  await click('Garrafa 1: somar 1 L')
  expect(total()).toBe('1 de 4 L')
  expect(water.db.logs).toMatchObject([{ day: TODAY, ml: 1000, goalMl: 4000 }])
  expect(button('Garrafa 1: cheia').disabled).toBe(true)
  await click('Desfazer o último')
  expect([total(), water.db.logs]).toEqual(['0 de 4 L', []])
})

it('o gole soma 100 ml', async () => {
  await open()
  await click('Gole, 100 ml')
  expect(total()).toBe('0,1 de 4 L')
})

it('passou da meta mostra a garrafa além', async () => {
  await open(logged(4500))
  expect(bottles()).toBe(5)
  expect(text()).toContain('+0,5 L além')
})

it('dois toques com a rede lenta contam duas vezes, mesmo com recarga no meio', async () => {
  const { water, slow } = slowWater()
  await open(water)
  await click('+1 L')
  await click('+1 L')
  expect(total()).toBe('2 de 4 L')
  window.dispatchEvent(new Event('focus'))
  await wait(200)
  expect(total()).toBe('2 de 4 L')
  await act(async () => slow.release())
  await wait()
  expect(total()).toBe('2 de 4 L')
  expect(water.db.logs).toHaveLength(2)
})

it('desfazer antes de gravar termina sem nada lançado', async () => {
  const { water, slow } = slowWater()
  await open(water)
  await click('+1 L')
  await click('Desfazer o último')
  expect(total()).toBe('0 de 4 L')
  await act(async () => slow.release())
  await wait()
  expect([total(), water.db.logs]).toEqual(['0 de 4 L', []])
})

it('se não gravar, o total volta, avisa e os hábitos ficam', async () => {
  const water = memoryWater()
  water.repo.add = async () => {
    throw new TypeError('Failed to fetch')
  }
  await open(water)
  await click('+1 L')
  await wait(200)
  expect(total()).toBe('0 de 4 L')
  expect(text()).toContain('Não foi possível salvar. Tente de novo.')
  expect(button('Hábito a')).toBeTruthy()
})

it('se a água não carregar, os hábitos ficam e dá para tentar de novo', async () => {
  const water = memoryWater()
  const logs = water.repo.logs
  water.repo.logs = async () => {
    throw new TypeError('Failed to fetch')
  }
  await open(water)
  expect(text()).toContain('Não foi possível carregar a água.')
  expect(button('Hábito a')).toBeTruthy()
  water.repo.logs = logs
  await click('Tentar de novo')
  expect(total()).toBe('0 de 4 L')
})

it('tela aberta além das 04:00: o primeiro toque não grava', async () => {
  const water = await open()
  clock = new Date('2026-12-29T15:00:00Z')
  await click('+1 L')
  expect(water.db.logs).toEqual([])
  expect(text()).toContain('O dia virou. Confira e toque de novo.')
  expect(text()).toContain('29 de dezembro')
  await click('+1 L')
  expect(water.db.logs).toMatchObject([{ day: '2026-12-29', ml: 1000 }])
})

it('ontem aceita lançamento no dia de ontem', async () => {
  const water = await open()
  await click('Ver ontem')
  await click('+1 L')
  expect(water.db.logs).toMatchObject([{ day: '2026-12-27' }])
})

it('ajustar a garrafa não mexe no que já foi lançado', async () => {
  const water = await open(logged(1000))
  await click('Ajustar')
  await type('Garrafa (ml)', '500')
  await click('Salvar')
  expect(total()).toBe('1 de 4 L')
  expect(bottles()).toBe(8)
  expect(buttons().some((b) => b.textContent === '+500 ml')).toBe(true)
  expect(water.db.logs).toEqual([{ id: 'l1', day: TODAY, ml: 1000, goalMl: 4000 }])
})

it('ajuste impossível avisa e a folha continua aberta', async () => {
  const water = await open()
  await click('Ajustar')
  await type('Meta (litros)', '20')
  await click('Salvar')
  expect(text()).toContain('A meta vai de 0,5 a 10 litros.')
  expect(document.querySelector('[role="dialog"]')).not.toBeNull()
  expect(water.db.settings.goalMl).toBe(4000)
  await type('Meta (litros)', '3,5')
  await click('Salvar')
  expect(water.db.settings.goalMl).toBe(3500)
})

it('primeiro acesso não mostra água', async () => {
  await open(memoryWater(), memoryRepo())
  expect(document.querySelector('.water')).toBeNull()
})
