// @vitest-environment jsdom
import { act, createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest'
import { createDayService } from '../../src/features/day/application/dayService'
import { createSleepService } from '../../src/features/day/application/sleepService'
import { createWaterService } from '../../src/features/day/application/waterService'
import { DayProvider } from '../../src/features/day/presentation/context'
import { Dock } from '../../src/app/shell/Dock'
import { TodayBoard } from '../../src/features/day/presentation/TodayBoard'
import TodayPage from '../../src/app/pages/TodayPage'
import { createMealService } from '../../src/features/nutrition/application/mealService'
import { BASE_MENU } from '../../src/features/nutrition/domain/baseMenu'
import { chosen, suggestion } from '../../src/features/nutrition/domain/meals'
import { SLOTS } from '../../src/features/nutrition/domain/menu'
import { MealProvider } from '../../src/features/nutrition/presentation/context'
// já carregadas: na tela o cartão e o "+" das refeições chegam sob demanda
import '../../src/features/nutrition/presentation/NextMealCard'
import '../../src/features/nutrition/presentation/QuickMeal'
// já carregada: na tela a gaveta chega sob demanda
import '../../src/features/day/presentation/routine/Composer'
import { Motion } from '../../src/shared/motion/Motion'
import { ToastProvider } from '../../src/shared/overlay/Toast'
import { item, memoryRepo, memorySleep, memoryWater, period } from './dayFakes'
import { memoryMeals } from './mealFakes'

const TODAY = '2026-12-28'
const YESTERDAY = '2026-12-27'
let clock = new Date('2026-12-28T15:00:00Z')

beforeAll(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  window.matchMedia = ((q: string) => ({ matches: !q.includes('reduced-motion'), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as never
})

let root: ReturnType<typeof createRoot>
beforeEach(() => {
  clock = new Date('2026-12-28T15:00:00Z')
})
afterEach(() => {
  act(() => root.unmount())
  document.body.innerHTML = ''
})

const wait = (ms = 30) => act(async () => new Promise((r) => setTimeout(r, ms)))
const three = () => ({ items: ['a', 'b', 'c'].map((id, position) => item(id, { position })), periods: ['a', 'b', 'c'].map((id) => period(id, '2026-12-01')) })

/** Onde a navegação parou, para conferir de fora. */
function Where() {
  const { pathname, state } = useLocation()
  return h('output', null, `${pathname} ${JSON.stringify(state)}`)
}

async function open(memory = memoryRepo(three()), route: string | { pathname: string; state: unknown } = '/', water = memoryWater(), meals?: ReturnType<typeof memoryMeals>) {
  const service = createDayService(memory.repo, () => clock)
  const waterService = createWaterService(water.repo, () => clock)
  const sleepService = createSleepService(memorySleep().repo, () => clock)
  root = createRoot(document.body.appendChild(document.createElement('div')))
  const tree = h(MemoryRouter, { initialEntries: [route] }, h(Motion, { load: () => Promise.reject(new Error('sem animação')), children: h(ToastProvider, null, h(DayProvider, { service, water: waterService, sleep: sleepService, children: meals
    ? h(MealProvider, { load: async () => createMealService(meals.repo, BASE_MENU, () => clock), water: waterService, children: h('div', null, h(TodayPage), h(Dock), h(Where)) })
    : h('div', null, h(TodayBoard), h(Dock)) })) }))
  await act(async () => root.render(tree))
  await wait()
  return memory
}

const buttons = () => [...document.querySelectorAll('button')]
const button = (text: string) => {
  const found = buttons().find((b) => b.textContent?.includes(text) || b.getAttribute('aria-label') === text)
  if (!found) throw new Error(`sem botão "${text}"`)
  return found
}
const click = async (text: string) => {
  await act(async () => button(text).click())
  await wait()
}
const pressed = (text: string) => button(text).getAttribute('aria-pressed')
const ring = () => document.querySelector('.day-ring')?.textContent
const text = () => document.body.textContent ?? ''
const deferred = () => {
  let release!: () => void
  const promise = new Promise<void>((r) => (release = r))
  return { promise, release }
}

it('tocar marca na hora e o anel vai de 1/3 para 2/3', async () => {
  const memory = memoryRepo(three())
  memory.db.checks.add(`${TODAY}:a`)
  const slow = deferred()
  const check = memory.repo.check
  memory.repo.check = async (id, day) => (await slow.promise, check(id, day))
  await open(memory)
  expect(ring()).toBe('1/3')
  await click('Hábito b')
  expect([pressed('Hábito b'), ring()]).toEqual(['true', '2/3'])
  // uma recarga no meio da gravação não desfaz a marca
  window.dispatchEvent(new Event('focus'))
  await wait(200)
  expect([pressed('Hábito b'), ring()]).toEqual(['true', '2/3'])
  await act(async () => slow.release())
  await wait()
  expect([pressed('Hábito b'), ring()]).toEqual(['true', '2/3'])
  expect(memory.db.checks.has(`${TODAY}:b`)).toBe(true)
})

it('falha ao gravar desfaz a marca e avisa', async () => {
  const memory = memoryRepo(three())
  memory.repo.check = async () => {
    throw new TypeError('Failed to fetch')
  }
  await open(memory)
  await click('Hábito a')
  expect([pressed('Hábito a'), ring()]).toEqual(['false', '0/3'])
  expect(text()).toContain('Não foi possível salvar. Tente de novo.')
})

it('dois toques seguidos terminam desmarcado', async () => {
  const memory = memoryRepo(three())
  const slow = deferred()
  const order: string[] = []
  const { check, uncheck } = memory.repo
  memory.repo.check = async (id, day) => (await slow.promise, order.push('marca'), check(id, day))
  memory.repo.uncheck = async (id, day) => (order.push('desmarca'), uncheck(id, day))
  await open(memory)
  await click('Hábito a')
  await click('Hábito a')
  expect(pressed('Hábito a')).toBe('false')
  await act(async () => slow.release())
  await wait()
  expect(order).toEqual(['marca', 'desmarca'])
  expect([pressed('Hábito a'), memory.db.checks.size]).toEqual(['false', 0])
})

it('Ontem mostra o dia anterior', async () => {
  const memory = memoryRepo(three())
  memory.db.checks.add(`${YESTERDAY}:a`)
  await open(memory)
  expect(document.querySelector('h1')?.textContent).toBe('Hoje')
  expect(pressed('Hábito a')).toBe('false')
  await click('Ver ontem')
  expect(document.querySelector('h1')?.textContent).toBe('Ontem')
  expect(text()).toContain('27 de dezembro')
  expect(pressed('Hábito a')).toBe('true')
})

it('voltar o foco depois das 04:00 mostra o dia novo', async () => {
  clock = new Date('2026-12-29T06:00:00Z') // 03:00 em São Paulo: ainda é dia 28
  const memory = memoryRepo(three())
  memory.db.checks.add(`${TODAY}:a`)
  await open(memory)
  expect(text()).toContain('28 de dezembro')
  clock = new Date('2026-12-29T07:30:00Z')
  window.dispatchEvent(new Event('focus'))
  await wait(200)
  expect(text()).toContain('29 de dezembro')
  expect(pressed('Hábito a')).toBe('false')
})

it('escrever em um dia que ficou velho é recusado e a tela se atualiza', async () => {
  const memory = await open()
  clock = new Date('2026-12-30T15:00:00Z')
  await click('Hábito a')
  expect(text()).toContain('O dia virou. Confira e toque de novo.')
  expect(text()).toContain('30 de dezembro')
  expect(memory.db.checks.size).toBe(0)
})

it('erro ao carregar mostra "Tentar de novo"', async () => {
  const memory = memoryRepo(three())
  const read = memory.repo.read
  memory.repo.read = async () => {
    throw new TypeError('Failed to fetch')
  }
  await open(memory)
  expect(text()).toContain('Não foi possível carregar o dia.')
  memory.repo.read = read
  await click('Tentar de novo')
  expect(pressed('Hábito a')).toBe('false')
})

it('os sugeridos vêm por período e cartão sem item não aparece', async () => {
  await open(memoryRepo({ items: [item('n', { block: 'night' }), item('m', { time: '07:30' })] }))
  expect([...document.querySelectorAll('h2')].map((e) => e.textContent)).toEqual(['Água', 'Sono', 'Sugeridos'])
  expect([...document.querySelectorAll('h3')].map((e) => e.textContent)).toEqual(['Manhã', 'Noite'])
  expect(button('Hábito m').textContent).toContain('07:30')
  expect(document.querySelector('.day-ring')).toBeNull()
})

it('o primeiro acesso abre a gaveta já em essencial; salvar mostra a lista', async () => {
  const memory = await open(memoryRepo())
  expect(text()).toContain('Comece com até 3 essenciais')
  expect(dialog()).toBeNull()
  await click('Montar minha rotina')
  expect(pressed('Essencial')).toBe('true')
  await click('Treinar')
  await click('Meditar')
  await click('Salvar 2')
  await wait(400)
  expect(memory.db.items.map((i) => i.title)).toEqual(['Treinar', 'Meditar'])
  expect(memory.db.periods.map((p) => p.validFrom)).toEqual([TODAY, TODAY])
  expect([dialog(), ring()]).toEqual([null, '0/2'])
})

it('uma recarga no meio da gravação não fecha a gaveta nem perde o aviso', async () => {
  const memory = memoryRepo()
  const openPeriod = memory.repo.openPeriod
  const slow = deferred()
  let calls = 0
  memory.repo.openPeriod = async (id, from) => {
    if (++calls === 2) {
      await slow.promise
      throw new TypeError('Failed to fetch')
    }
    return openPeriod(id, from)
  }
  await open(memory)
  await click('Montar minha rotina')
  await click('Treinar')
  await click('Meditar')
  await click('Salvar 2')
  window.dispatchEvent(new Event('focus'))
  await wait(200)
  expect(dialog()).not.toBeNull()
  await act(async () => slow.release())
  await wait()
  expect(dialog()?.textContent).toContain('Só parte foi salva.')
  expect(ring()).toBe('0/1')
})

it('"Editar" leva para a tela Rotina', async () => {
  await open()
  expect([...document.querySelectorAll('a')].find((a) => a.textContent?.includes('Editar'))?.getAttribute('href')).toBe('/rotina')
})

const dialog = () => document.querySelector('[role="dialog"]')

it('não mostra nada de "a reduzir"', async () => {
  await open()
  expect(text()).not.toMatch(/A reduzir|Registrar uso/)
})

it('o + abre a folha com a água', async () => {
  await open(memoryRepo(three()), { pathname: '/', state: { registrar: true } })
  expect(dialog()?.textContent).toMatch(/Registrar.*Água/s)
})

it('+ abre a folha em hoje, mesmo vendo ontem, e não abre de novo ao fechar', async () => {
  await open()
  await click('Ver ontem')
  await click('Registro rápido')
  expect(document.querySelector('h1')?.textContent).toBe('Hoje')
  expect(dialog()).not.toBeNull()
  await click('Fechar')
  await wait(400)
  expect(dialog()).toBeNull()
})

it('depois das 04:00, o toque na tela do dia anterior não grava; o segundo grava no dia novo', async () => {
  const memory = await open()
  clock = new Date('2026-12-29T15:00:00Z')
  await click('Hábito a')
  expect(memory.db.checks.size).toBe(0)
  expect(text()).toContain('O dia virou. Confira e toque de novo.')
  expect(text()).toContain('29 de dezembro')
  await click('Hábito a')
  expect([...memory.db.checks]).toEqual(['2026-12-29:a'])
})

it('sem nenhum item para mostrar, oferece adicionar', async () => {
  await open(memoryRepo({ items: [item('x', { active: false })] }))
  expect(text()).toContain('Nada por aqui ainda.')
  await click('Adicionar')
  expect(dialog()?.getAttribute('aria-labelledby')).toBeTruthy()
  expect(pressed('Sugerido')).toBe('true')
})

const inSheet = (label: string) => [...dialog()!.querySelectorAll('button')].find((b) => b.textContent === label)

it('+ soma água em hoje, mesmo vendo ontem, e o Desfazer tira', async () => {
  const water = memoryWater()
  await open(memoryRepo(three()), '/', water)
  await click('Ver ontem')
  await click('Registro rápido')
  await act(async () => inSheet('+1 L')!.click())
  await wait(400)
  expect(water.db.logs).toMatchObject([{ day: TODAY, ml: 1000 }])
  expect(dialog()).toBeNull()
  expect(document.querySelector('.toast')?.textContent).toContain('+1 L de água.')
  await click('Desfazer')
  expect(water.db.logs).toEqual([])
})

it('no primeiro acesso o + não mostra água', async () => {
  await open(memoryRepo(), { pathname: '/', state: { registrar: true } })
  expect(inSheet('+1 L')).toBeUndefined()
})

const where = () => document.querySelector('output')?.textContent ?? ''
const card = () => document.querySelector('.next-meal')?.textContent ?? ''
const headings = () => [...document.querySelectorAll('h2')].map((e) => e.textContent).filter((t) => t !== 'Registrar')
const openWithMeals = async (meals = memoryMeals(), memory = memoryRepo(three())) => {
  await open(memory, '/', memoryWater(), meals)
  return meals
}

it('o cartão da próxima refeição vem depois da água', async () => {
  await openWithMeals()
  expect(headings()).toEqual(['Essenciais', 'Água', 'Próxima refeição', 'Sono'])
  for (const part of ['Café da manhã', '07:45', 'Ovos no pão']) expect(card()).toContain(part)
})

it('"Comi" no Hoje marca e passa para o almoço; "Desfazer" volta', async () => {
  const { db } = await openWithMeals()
  await click('Comi')
  expect(db.logs).toMatchObject([{ day: TODAY, slot: 'breakfast' }])
  expect(card()).toContain('Frango + arroz')
  await click('Desfazer')
  expect(db.logs).toEqual([])
  expect(card()).toContain('Ovos no pão')
})

it('com as quatro marcadas, o cartão some', async () => {
  const logs = SLOTS.map((slot) => ({ ...chosen(BASE_MENU, slot, suggestion(BASE_MENU, TODAY, slot), clock.toISOString()), day: TODAY }))
  await openWithMeals(memoryMeals({ logs }))
  expect(card()).toBe('')
  expect(headings()).not.toContain('Próxima refeição')
})

it('tocar no cartão abre Refeições', async () => {
  await openWithMeals()
  await act(async () => document.querySelector<HTMLAnchorElement>('.next-meal-open')!.click())
  await wait()
  expect(where()).toContain('/refeicoes')
})

it('pelo +, "Comi" marca a próxima pelo nome e o cartão acompanha', async () => {
  const { db } = await openWithMeals()
  await click('Registro rápido')
  await act(async () => inSheet('Comi: Ovos no pão')!.click())
  await wait(400)
  expect(db.logs).toMatchObject([{ day: TODAY, slot: 'breakfast' }])
  expect(dialog()).toBeNull()
  expect(card()).toContain('Frango + arroz')
})

it('pelo +, "Comi fora" leva a Refeições com o campo pedido', async () => {
  await openWithMeals()
  await click('Registro rápido')
  await act(async () => inSheet('Comi fora')!.click())
  await wait(400)
  expect(where()).toBe('/refeicoes {"fora":true}')
})

it('no primeiro acesso não há cartão; o + mostra a refeição e não a água', async () => {
  await openWithMeals(memoryMeals(), memoryRepo())
  expect(card()).toBe('')
  await click('Registro rápido')
  expect(inSheet('Comi: Ovos no pão')).toBeTruthy()
  expect(inSheet('+1 L')).toBeUndefined()
})

it('se as refeições não carregarem, o resto fica e dá para tentar de novo', async () => {
  const meals = memoryMeals()
  const logs = meals.repo.logs
  let fail = true
  meals.repo.logs = async (day) => {
    if (fail) throw new TypeError('Failed to fetch')
    return logs(day)
  }
  await openWithMeals(meals)
  expect(headings()).toEqual(['Essenciais', 'Água', 'Próxima refeição', 'Sono'])
  expect(text()).toContain('Não foi possível carregar as refeições.')
  expect(ring()).toBe('0/3')
  fail = false
  await click('Tentar de novo')
  expect(card()).toContain('Ovos no pão')
})

it('vendo ontem, o cartão é o de ontem', async () => {
  const { db } = await openWithMeals()
  await click('Ver ontem')
  expect(card()).toContain('Pote')
  await click('Comi')
  expect(db.logs).toMatchObject([{ day: YESTERDAY, slot: 'breakfast' }])
})
