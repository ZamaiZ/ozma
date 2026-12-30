// @vitest-environment jsdom
import { act, createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest'
import { createWaterService } from '../../src/features/day/application/waterService'
import { createMealService } from '../../src/features/nutrition/application/mealService'
import { BASE_MENU } from '../../src/features/nutrition/domain/baseMenu'
import { chosen, suggestion } from '../../src/features/nutrition/domain/meals'
import type { Slot } from '../../src/features/nutrition/domain/menu'
import { MealProvider } from '../../src/features/nutrition/presentation/context'
import MealsPage from '../../src/features/nutrition/presentation/MealsPage'
import NextMealCard from '../../src/features/nutrition/presentation/NextMealCard'
import { Motion } from '../../src/shared/motion/Motion'
import { ToastProvider } from '../../src/shared/overlay/Toast'
import { memoryWater } from './dayFakes'
import { memoryMeals } from './mealFakes'
import { button, click, field, setupDom, text, type, wait } from './screen'

beforeAll(setupDom)

// terça-feira, meio-dia em São Paulo
const NOON = new Date('2026-12-29T15:00:00Z')
const TODAY = '2026-12-29'
let clock = NOON
let root: ReturnType<typeof createRoot>
beforeEach(() => void (clock = NOON))
afterEach(() => {
  act(() => root.unmount())
  document.body.innerHTML = ''
})

const eaten = (...slots: Slot[]) => slots.map((slot) => ({ ...chosen(BASE_MENU, slot, suggestion(BASE_MENU, TODAY, slot), NOON.toISOString()), day: TODAY }))

type Extra = {
  water?: ReturnType<typeof memoryWater>
  state?: unknown
  /** O cartão do Hoje junto da tela, como duas telas abertas ao mesmo tempo. */
  card?: boolean
  /** Roda antes de o serviço chegar; lançar simula a falta de rede para baixá-lo. */
  download?: () => void
}

async function open(meals = memoryMeals(), { water = memoryWater(), state, card, download }: Extra = {}) {
  const service = createMealService(meals.repo, BASE_MENU, () => clock)
  const waterService = createWaterService(water.repo, () => clock)
  root = createRoot(document.body.appendChild(document.createElement('div')))
  const tree = h(
    MemoryRouter,
    { initialEntries: [{ pathname: '/refeicoes', state }] },
    h(Motion, { load: () => Promise.reject(new Error('sem animação')), children: h(ToastProvider, null, h(MealProvider, { load: async () => (download?.(), service), water: waterService, children: h('div', null, h(MealsPage), card ? h(NextMealCard, { which: 'today' }) : null) })) }),
  )
  await act(async () => root.render(tree))
  await wait()
  return meals
}

const hero = () => document.querySelector('.meal-hero')?.textContent ?? ''
const rings = () => document.querySelector('.meal-rings')?.textContent ?? ''
const marks = () => [...document.querySelectorAll('.meal-row .chk')].map((b) => [b.getAttribute('aria-label'), b.getAttribute('aria-pressed')])
const deferred = () => {
  let release!: () => void
  const promise = new Promise<void>((r) => (release = r))
  return { promise, release }
}

it('destaca a primeira refeição não marcada', async () => {
  await open()
  expect(text()).toContain('terça-feira, 29 de dezembro')
  for (const part of ['Próxima', 'Café da manhã', '07:45', 'Pote', '366 kcal', '27 g de proteína']) expect(hero()).toContain(part)
  expect(marks().map(([label]) => label)).toEqual(['Comi: Almoço', 'Comi: Lanche', 'Comi: Jantar'])
  expect(document.querySelector('.meal-hero img')?.getAttribute('src')).toBe('/img/food/pote.webp')
})

it('um toque marca, soma nos anéis e passa para a próxima', async () => {
  const { db } = await open()
  await click('Comi')
  expect(hero()).toContain('Almoço')
  expect(hero()).toContain('Patinho + macarrão')
  expect(rings()).toContain('27 g')
  expect(rings()).toContain('366')
  expect(db.logs).toMatchObject([{ day: TODAY, slot: 'breakfast', eatenAt: NOON.toISOString() }])
})

it('"Desfazer" volta para antes', async () => {
  const { db } = await open()
  await click('Comi')
  await click('Desfazer')
  expect(db.logs).toEqual([])
  expect(hero()).toContain('Café da manhã')
})

it('toques repetidos no "Comi" marcam uma refeição só', async () => {
  const { db } = await open()
  const first = button('Comi') as HTMLButtonElement
  await act(async () => {
    first.click()
    first.click()
  })
  await act(async () => (button('Comi') as HTMLButtonElement).click())
  await wait()
  expect(db.logs.map((l) => l.slot)).toEqual(['breakfast'])
  await wait(550)
  await click('Comi')
  expect(db.logs.map((l) => l.slot)).toEqual(['breakfast', 'lunch'])
})

it('"Desfazer" antes de o banco responder termina sem registro', async () => {
  const memory = memoryMeals()
  const slow = deferred()
  const save = memory.repo.save
  memory.repo.save = async (day, log) => (await slow.promise, save(day, log))
  await open(memory)
  await click('Comi')
  await click('Desfazer')
  expect(hero()).toContain('Café da manhã')
  await act(async () => slow.release())
  await wait()
  expect(memory.db.logs).toEqual([])
  expect(hero()).toContain('Café da manhã')
})

it('o círculo marca e desmarca a própria refeição', async () => {
  const { db } = await open()
  await click('Comi: Lanche')
  expect(db.logs).toMatchObject([{ slot: 'snack', eatenAt: NOON.toISOString() }])
  await click('Comi: Lanche')
  expect(db.logs).toMatchObject([{ slot: 'snack', eatenAt: null }])
  expect(marks()).toContainEqual(['Comi: Lanche', 'false'])
})

it('tocar numa linha leva aquela refeição para o destaque', async () => {
  const { db } = await open()
  await click('Jantar')
  expect(hero()).toContain('Jantar')
  expect(hero()).toContain('Frango + arroz')
  expect(hero()).not.toContain('Próxima')
  expect(document.querySelectorAll('.meal-hero .plate img')).toHaveLength(4)
  await click('Comi')
  expect(db.logs.map((l) => l.slot)).toEqual(['dinner'])
  expect(hero()).toContain('Café da manhã')
})

it('uma refeição já comida no destaque mostra "Comido", que desmarca', async () => {
  const { db } = await open(memoryMeals({ logs: eaten('breakfast') }))
  await click('Café da manhã')
  await click('Comido')
  expect(db.logs).toMatchObject([{ slot: 'breakfast', eatenAt: null }])
})

it('com as quatro marcadas, o dia está registrado', async () => {
  const { db } = await open(memoryMeals({ logs: eaten('breakfast', 'lunch', 'snack') }))
  await click('Comi')
  expect(db.logs).toHaveLength(4)
  expect(hero()).toContain('Dia registrado')
  expect(marks()).toHaveLength(4)
})

it('passar da meta continua contando, sem aviso', async () => {
  const meals = memoryMeals({ logs: [{ day: TODAY, slot: 'lunch', source: 'off', choice: null, name: 'Rodízio', kcal: 3000, protein: 200, carb: null, fat: null, eatenAt: NOON.toISOString() }] })
  await open(meals)
  expect(rings()).toContain('200 g')
  expect(rings()).toContain('3.000')
})

it('o anel de água usa o total e a meta do dia', async () => {
  const water = memoryWater({ logs: [{ id: 'w1', ml: 1000, goalMl: 4000, day: TODAY }] })
  await open(memoryMeals(), { water })
  expect(rings()).toContain('1 L')
  expect(rings()).toContain('água de 4 L')
})

it('"Ver ontem" mostra o cardápio de ontem e grava na data de ontem', async () => {
  const { db } = await open()
  await click('Ver ontem')
  expect(hero()).toContain('Ovos no pão')
  await click('Comi')
  expect(db.logs).toMatchObject([{ day: '2026-12-28', slot: 'breakfast' }])
})

it('depois das 04:00, o toque na tela do dia anterior não grava', async () => {
  const { db } = await open()
  clock = new Date('2026-12-30T15:00:00Z')
  await click('Comi')
  expect(db.logs).toEqual([])
  expect(text()).toContain('O dia virou. Confira e toque de novo.')
  expect(text()).toContain('30 de dezembro')
  expect(hero()).toContain('Cuscuz')
})

it('se não gravar, a marca volta e avisa', async () => {
  const memory = memoryMeals()
  memory.repo.save = async () => {
    throw new TypeError('Failed to fetch')
  }
  await open(memory)
  await click('Comi')
  await wait(100)
  expect(hero()).toContain('Café da manhã')
  expect(text()).toContain('Não foi possível salvar. Tente de novo.')
  expect(rings()).toContain('0 g')
})

it('erro ao carregar mostra "Tentar de novo"', async () => {
  const memory = memoryMeals()
  const logs = memory.repo.logs
  let fail = true
  memory.repo.logs = async (day) => {
    if (fail) throw new TypeError('Failed to fetch')
    return logs(day)
  }
  await open(memory)
  expect(text()).toContain('Não foi possível carregar as refeições.')
  fail = false
  await click('Tentar de novo')
  expect(hero()).toContain('Pote')
})

it('foto que não carrega some sem tirar o lugar dela', async () => {
  await open()
  const img = document.querySelector<HTMLImageElement>('.meal-hero img')!
  await act(async () => void img.dispatchEvent(new Event('error')))
  expect(img.style.visibility).toBe('hidden')
})

const dialog = () => document.querySelector('[role="dialog"]')
const inSheet = (label: string) => {
  const all = [...dialog()!.querySelectorAll('button')]
  const found = all.find((b) => b.textContent === label) ?? all.find((b) => b.textContent?.includes(label))
  if (!found) throw new Error(`sem botão "${label}" na folha`)
  return found
}
const tap = async (label: string) => {
  await act(async () => inSheet(label).click())
  await wait()
}
/** A folha anima para sair: espera o painel ir embora. */
const closed = async () => {
  await wait(400)
  expect(dialog()).toBeNull()
}

it('trocar o café: 5 opções, "Usar" troca sem marcar', async () => {
  const { db } = await open()
  await click('Trocar')
  expect(dialog()!.querySelectorAll('.swap-options button')).toHaveLength(5)
  await tap('Cuscuz')
  await tap('Usar')
  await closed()
  expect(hero()).toContain('Cuscuz')
  expect(db.logs).toMatchObject([{ slot: 'breakfast', choice: { kind: 'option', option: 'cuscuz' }, eatenAt: null }])
})

it('montar o prato mostra o total e "Comi" grava', async () => {
  const { db } = await open(memoryMeals({ logs: eaten('breakfast') }))
  await click('Trocar')
  await tap('Músculo')
  await tap('Arroz')
  expect(dialog()?.textContent).toContain('556 kcal')
  expect(dialog()?.textContent).toContain('≈')
  await tap('Comi')
  await closed()
  expect(db.logs.find((l) => l.slot === 'lunch')).toMatchObject({ choice: { kind: 'plate', protein: 'musculo', carb: 'arroz' }, kcal: 556, eatenAt: NOON.toISOString() })
  expect(hero()).toContain('Lanche')
})

it('trocar a fruta não muda os números', async () => {
  const { db } = await open()
  await click('Trocar')
  await tap('Manga')
  await tap('Usar')
  expect(db.logs).toMatchObject([{ choice: { kind: 'option', option: 'pote', fruit: 'manga' }, kcal: 366, protein: 27 }])
  expect(document.querySelector('.meal-hero .meal-fruit')?.getAttribute('src')).toBe('/img/food/manga.webp')
})

it('a refeição rápida está no fim de toda folha', async () => {
  const { db } = await open(memoryMeals({ logs: eaten('breakfast') }))
  await click('Trocar')
  await tap('Sem ânimo para cozinhar')
  await tap('Comi')
  expect(db.logs.find((l) => l.slot === 'lunch')).toMatchObject({ source: 'quick', kcal: 490, protein: 53 })
})

it('trocar uma refeição marcada mantém a marca com os valores novos', async () => {
  const { db } = await open(memoryMeals({ logs: eaten('lunch') }))
  await click('Almoço')
  await click('Trocar')
  await tap('Lombo')
  await tap('Usar')
  await closed()
  expect(db.logs).toMatchObject([{ slot: 'lunch', kcal: 560, eatenAt: NOON.toISOString() }])
  expect(hero()).toContain('Comido')
})

it('"Comi fora" aceita vírgula e deixa vazio o que não foi informado', async () => {
  const { db } = await open()
  await click('Comi fora')
  await type('O que foi?', 'Pizza')
  await type('Proteína em gramas (opcional)', '32,5')
  await tap('Anotar')
  await closed()
  expect(db.logs).toMatchObject([{ slot: 'breakfast', source: 'off', name: 'Pizza', protein: 32.5, kcal: null, eatenAt: NOON.toISOString() }])
  expect(rings()).toContain('32,5 g')
  expect(hero()).toContain('Almoço')
  await click('Desfazer')
  expect(db.logs).toEqual([])
})

it('"Comi fora" entende milhar com ponto e não grava sem nome ou com valor inválido', async () => {
  const { db } = await open()
  await click('Comi fora')
  expect(inSheet('Anotar').disabled).toBe(true)
  await type('O que foi?', 'Rodízio')
  await type('Energia em kcal (opcional)', 'muito')
  expect(inSheet('Anotar').disabled).toBe(true)
  expect(dialog()?.textContent).toContain('A energia vai de 0 a 5.000 kcal.')
  await type('Energia em kcal (opcional)', '1.200')
  await tap('Anotar')
  expect(db.logs).toMatchObject([{ name: 'Rodízio', kcal: 1200, protein: null }])
})

it('uma refeição "comi fora" também pode ser trocada', async () => {
  const { db } = await open(memoryMeals({ logs: [{ day: TODAY, slot: 'breakfast', source: 'off', choice: null, name: 'Padaria', kcal: null, protein: null, carb: null, fat: null, eatenAt: NOON.toISOString() }] }))
  await click('Café da manhã')
  expect(hero()).toContain('sem valores')
  await click('Trocar')
  await tap('Panqueca')
  await tap('Usar')
  expect(db.logs).toMatchObject([{ source: 'menu', name: 'Panqueca', kcal: 403 }])
})

it('chegando pelo "+" com "Comi fora", o campo já vem aberto na próxima refeição', async () => {
  await open(memoryMeals({ logs: eaten('breakfast') }), { state: { fora: true } })
  expect(dialog()?.textContent).toContain('Almoço')
  expect(field('O que foi?')).toBeTruthy()
})

it('"Semana pronta" mostra os sete dias, de segunda a domingo, com o de hoje em destaque', async () => {
  await open()
  await click('Semana pronta')
  const days = [...dialog()!.querySelectorAll('.week-day')]
  expect(days.map((d) => d.querySelector('h3')?.textContent)).toEqual(['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'])
  expect(days.map((d) => d.getAttribute('aria-current'))).toEqual([null, 'date', null, null, null, null, null])
  for (const part of ['Pote', 'Patinho + macarrão', 'Sanduíche', 'Frango + arroz', '1.805 kcal · 153 g']) expect(days[1].textContent).toContain(part)
})

it('"Voltar às sugestões" desfaz as trocas e mantém o que foi comido', async () => {
  const { db } = await open(memoryMeals({ logs: eaten('lunch') }))
  await click('Trocar')
  await tap('Cuscuz')
  await tap('Usar')
  await closed()
  expect(hero()).toContain('Cuscuz')
  await click('Semana pronta')
  await tap('Voltar às sugestões')
  await closed()
  expect(hero()).toContain('Pote')
  expect(db.logs.map((l) => l.slot)).toEqual(['lunch'])
})

it('"Cozinha" leva para a tela da cozinha', async () => {
  await open()
  expect([...document.querySelectorAll('a')].find((a) => a.textContent?.includes('Cozinha'))?.getAttribute('href')).toBe('/refeicoes/cozinha')
})

const press = async (selector: string) => {
  await act(async () => document.querySelector<HTMLButtonElement>(selector)!.click())
  await wait()
}
/** O café em destaque: se a tela já passou para a próxima, toca na linha dele. */
const lookAtBreakfast = async () => {
  if (!hero().includes('Café da manhã')) await click('Café da manhã')
}
const holdFirstSave = (memory: ReturnType<typeof memoryMeals>) => {
  const slow = deferred()
  const save = memory.repo.save
  let first = true
  memory.repo.save = async (day, log) => {
    if (first) {
      first = false
      await slow.promise
    }
    return save(day, log)
  }
  return slow
}
const OFF = { day: TODAY, slot: 'breakfast' as const, source: 'off' as const, choice: null, name: 'Rodízio', kcal: 900, protein: 40, carb: null, fat: null, eatenAt: NOON.toISOString() }

it('o que uma tela está gravando já aparece nas outras', async () => {
  const memory = memoryMeals()
  const slow = holdFirstSave(memory)
  await open(memory, { card: true })
  await press('.next-meal button')
  expect(hero()).toContain('Almoço')
  await act(async () => slow.release())
})

it('as gravações de telas diferentes saem na ordem dos toques', async () => {
  const memory = memoryMeals()
  const slow = holdFirstSave(memory)
  await open(memory, { card: true })
  await press('.next-meal button')
  await lookAtBreakfast()
  await click('Trocar')
  await tap('Cuscuz')
  await tap('Comi')
  await act(async () => slow.release())
  await wait()
  expect(memory.db.logs).toMatchObject([{ slot: 'breakfast', name: 'Cuscuz' }])
})

it('desmarcar uma "comi fora" tem "Desfazer": o que foi digitado volta', async () => {
  const { db } = await open(memoryMeals({ logs: [OFF] }))
  await press('.meal-row .chk[aria-label="Comi: Café da manhã"]')
  expect(db.logs).toEqual([])
  await click('Desfazer')
  expect(db.logs).toMatchObject([{ name: 'Rodízio', kcal: 900, protein: 40 }])
})

it('desmarcar pelo destaque também dá para desfazer', async () => {
  const { db } = await open(memoryMeals({ logs: [OFF] }))
  await click('Café da manhã')
  await click('Comido')
  await click('Desfazer')
  expect(db.logs).toMatchObject([{ name: 'Rodízio' }])
})

it('trocar uma "comi fora" por um prato do cardápio tem "Desfazer"', async () => {
  const { db } = await open(memoryMeals({ logs: [OFF] }))
  await click('Café da manhã')
  await click('Trocar')
  await tap('Panqueca')
  await tap('Usar')
  expect(db.logs).toMatchObject([{ name: 'Panqueca' }])
  await click('Desfazer')
  expect(db.logs).toMatchObject([{ name: 'Rodízio', kcal: 900 }])
})

it('o dia virou: "Usar" não grava e a folha fica, para tocar de novo', async () => {
  const { db } = await open()
  await click('Trocar')
  await tap('Cuscuz')
  clock = new Date('2026-12-30T08:00:00Z')
  await tap('Usar')
  await wait(400)
  expect(db.logs).toEqual([])
  expect(dialog()).not.toBeNull()
  await tap('Usar')
  expect(db.logs).toMatchObject([{ day: '2026-12-30' }])
})

it('depois de "Tentar de novo", a tela continua acompanhando o que muda fora dela', async () => {
  let offline = true
  const memory = memoryMeals()
  await open(memory, {
    download: () => {
      if (!offline) return
      offline = false
      throw new TypeError('Failed to fetch')
    },
  })
  expect(text()).toContain('Não foi possível carregar as refeições.')
  await click('Tentar de novo')
  // marcado em outro aparelho
  memory.db.logs.push(...eaten('breakfast'))
  await act(async () => void window.dispatchEvent(new Event('focus')))
  await wait(200)
  expect(hero()).toContain('Almoço')
})
