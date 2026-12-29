// @vitest-environment jsdom
import { act, createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest'
import { createDayService } from '../../src/features/day/application/dayService'
import { DayProvider } from '../../src/features/day/presentation/context'
import { Dock } from '../../src/app/shell/Dock'
import { TodayBoard } from '../../src/features/day/presentation/TodayBoard'
import { Motion } from '../../src/shared/motion/Motion'
import { ToastProvider } from '../../src/shared/overlay/Toast'
import { item, memoryRepo, period } from './dayFakes'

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

async function open(memory = memoryRepo(three()), route: string | { pathname: string; state: unknown } = '/') {
  const service = createDayService(memory.repo, () => clock)
  root = createRoot(document.body.appendChild(document.createElement('div')))
  const tree = h(MemoryRouter, { initialEntries: [route] }, h(Motion, { load: () => Promise.reject(new Error('sem animação')), children: h(ToastProvider, null, h(DayProvider, { service, children: h('div', null, h(TodayBoard), h(Dock)) })) }))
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
  expect([...document.querySelectorAll('h2')].map((e) => e.textContent)).toEqual(['Sugeridos'])
  expect([...document.querySelectorAll('h3')].map((e) => e.textContent)).toEqual(['Manhã', 'Noite'])
  expect(button('Hábito m').textContent).toContain('07:30')
  expect(document.querySelector('.day-ring')).toBeNull()
})

const type = async (label: string, value: string) => {
  const input = [...document.querySelectorAll('label')].find((l) => l.querySelector('span')?.textContent === label)!.querySelector('input')!
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

it('a quarta ideia não marca e explica o limite', async () => {
  await open(memoryRepo())
  expect(text()).toContain('Comece com até 3 essenciais')
  for (const idea of ['Acordar no horário', 'Treinar', 'Caminhar', 'Ler 10 páginas']) await click(idea)
  expect([pressed('Caminhar'), pressed('Ler 10 páginas')]).toEqual(['true', 'false'])
  expect(text()).toContain('São no máximo 3 essenciais.')
})

it('Começar cria as ideias marcadas e mostra a lista', async () => {
  const memory = await open(memoryRepo())
  expect(button('Começar').disabled).toBe(true)
  await click('Treinar')
  await click('Criar o meu')
  await type('Nome', 'Meditar')
  await click('Adicionar')
  expect(pressed('Meditar')).toBe('true')
  expect(memory.db.items).toEqual([])
  await click('Começar')
  expect(memory.db.items.map((i) => [i.title, i.block])).toEqual([['Treinar', 'morning'], ['Meditar', 'morning']])
  expect(memory.db.periods.map((p) => p.validFrom)).toEqual([TODAY, TODAY])
  expect(ring()).toBe('0/2')
})

it('formulário sem nome mostra "Dê um nome." e não grava', async () => {
  const memory = await open()
  await click('Editar')
  await click('Adicionar em Sugeridos')
  await click('Salvar')
  expect(text()).toContain('Dê um nome.')
  expect(memory.db.items).toHaveLength(3)
})

it('trocar um essencial avisa "Vale a partir de amanhã."', async () => {
  const memory = await open()
  await click('Editar')
  await click('Editar Hábito a')
  await act(async () => document.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click())
  await click('Salvar')
  expect(text()).toContain('Vale a partir de amanhã.')
  expect(memory.db.periods.find((p) => p.itemId === 'a')?.validUntil).toBe('2026-12-29')
  await click('Concluir')
  expect(ring()).toBe('0/3')
})

it('o quarto essencial é recusado no formulário, sem criar o item', async () => {
  const memory = await open()
  await click('Editar')
  await click('Adicionar em Essenciais')
  await type('Nome', 'Quarto')
  await click('Salvar')
  expect(text()).toContain('São no máximo 3 essenciais.')
  expect(memory.db.items).toHaveLength(3)
})

it('remover oferece Desfazer', async () => {
  const memory = await open()
  await click('Editar')
  await click('Remover Hábito a')
  expect(memory.db.items.find((i) => i.id === 'a')?.active).toBe(false)
  expect(text()).toContain('Removido. Sai de Hoje amanhã.')
  await click('Desfazer')
  expect(memory.db.items.find((i) => i.id === 'a')?.active).toBe(true)
  expect(button('Editar Hábito a')).toBeTruthy()
})

it('sem essenciais ainda dá para editar', async () => {
  await open(memoryRepo({ items: [item('s')] }))
  await click('Editar')
  expect([...document.querySelectorAll('h2')].map((e) => e.textContent)).toEqual(['Essenciais', 'Sugeridos', 'A reduzir'])
})

const vice = () => item('r', { kind: 'reduce', title: 'Nome-Real', nickname: 'Apelido', block: null })
const uses = () => document.querySelector('.count')?.textContent
const dialog = () => document.querySelector('[role="dialog"]')

it('registrar em 3 toques sobe o contador; Desfazer volta', async () => {
  const memory = await open(memoryRepo({ items: [vice()] }))
  expect(uses()).toBe('0')
  await click('Apelido')
  expect(button('Registrar').disabled).toBe(true)
  await click('Tédio')
  await click('Registrar')
  expect(uses()).toBe('1')
  expect(memory.db.uses).toMatchObject([{ itemId: 'r', day: TODAY, trigger: 'boredom', note: null }])
  expect(dialog()).toBeNull()
  await click('Desfazer')
  expect(uses()).toBe('0')
  expect(memory.db.uses).toEqual([])
})

it('a folha e o aviso mostram o apelido, nunca o nome', async () => {
  await open(memoryRepo({ items: [vice()] }))
  await click('Apelido')
  expect(dialog()?.textContent).toContain('Apelido')
  expect(text()).not.toContain('Nome-Real')
  await click('Outro')
  await click('Registrar')
  expect(document.querySelector('.toast')?.textContent).toContain('Registrado: Apelido.')
  expect(text()).not.toContain('Nome-Real')
  await click('Editar')
  expect(text()).not.toContain('Nome-Real')
})

it('se o registro não gravar, o contador volta e a folha reabre como estava', async () => {
  const memory = memoryRepo({ items: [vice()] })
  memory.repo.addUse = async () => {
    throw new TypeError('Failed to fetch')
  }
  await open(memory)
  await click('Apelido')
  await click('Ansiedade')
  await click('Registrar')
  await wait(200)
  expect(uses()).toBe('0')
  expect(text()).toContain('Não foi possível salvar. Tente de novo.')
  expect(dialog()).not.toBeNull()
  expect(pressed('Ansiedade')).toBe('true')
})

it('+ abre o registro de hoje, mesmo vendo ontem, e não abre de novo ao fechar', async () => {
  const memory = await open(memoryRepo({ items: [vice(), item('s', { kind: 'reduce', nickname: 'Outra', block: null })] }))
  await click('Ver ontem')
  await click('Registrar uso')
  expect(document.querySelector('h1')?.textContent).toBe('Hoje')
  expect(dialog()).not.toBeNull()
  // com dois itens, nenhum vem escolhido
  await click('Tédio')
  expect(button('Registrar').disabled).toBe(true)
  await click('Fechar')
  await wait(400)
  expect(dialog()).toBeNull()
  expect(memory.db.uses).toEqual([])
})

it('+ sem itens a reduzir oferece cadastrar', async () => {
  await open(memoryRepo(three()), { pathname: '/', state: { registrar: true } })
  expect(dialog()?.textContent).toContain('Nada para reduzir ainda.')
  await click('Cadastrar')
  await wait(400)
  expect(dialog()).toBeNull()
  expect([...document.querySelectorAll('label span')].map((e) => e.textContent)).toContain('Apelido')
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

it('folha aberta antes das 04:00 pede para confirmar antes de gravar no dia novo', async () => {
  const memory = await open(memoryRepo({ items: [vice()] }))
  await click('Apelido')
  await click('Tédio')
  clock = new Date('2026-12-29T15:00:00Z')
  await click('Registrar')
  expect(memory.db.uses).toEqual([])
  expect(text()).toContain('O dia virou. Confira e registre de novo.')
  expect(dialog()).not.toBeNull()
  expect(pressed('Tédio')).toBe('true')
  await click('Registrar')
  expect(memory.db.uses).toMatchObject([{ day: '2026-12-29' }])
})

it('dois toques em "Remover" e depois "Desfazer" devolvem o essencial como estava', async () => {
  const memory = await open()
  await click('Editar')
  const items = memory.repo.items
  const slow = deferred()
  memory.repo.items = async () => (await slow.promise, items())
  const trash = button('Remover Hábito a')
  await act(async () => trash.click())
  await wait()
  await act(async () => trash.click())
  await wait()
  await act(async () => slow.release())
  await wait()
  await click('Desfazer')
  expect(memory.db.items.find((i) => i.id === 'a')?.active).toBe(true)
  expect(memory.db.periods.find((p) => p.itemId === 'a')?.validUntil).toBeNull()
})

it('se o "Começar" falhar, as escolhas ficam e o aviso aparece', async () => {
  const memory = memoryRepo()
  memory.repo.openPeriod = async () => {
    throw new TypeError('Failed to fetch')
  }
  await open(memory)
  await click('Treinar')
  await click('Começar')
  expect(memory.db.items).toEqual([])
  expect(pressed('Treinar')).toBe('true')
  expect(text()).toContain('Não foi possível salvar. Tente de novo.')
})

it('se o "Começar" gravar só parte, avisa e não deixa item pela metade', async () => {
  const memory = memoryRepo()
  const openPeriod = memory.repo.openPeriod
  let calls = 0
  memory.repo.openPeriod = async (id, from) => {
    if (++calls === 2) throw new TypeError('Failed to fetch')
    return openPeriod(id, from)
  }
  await open(memory)
  await click('Treinar')
  await click('Caminhar')
  await click('Começar')
  expect(memory.db.items.map((i) => i.title)).toEqual(['Treinar'])
  expect(document.querySelector('.toast')?.textContent).toContain('Só parte foi salva.')
  expect(ring()).toBe('0/1')
})

it('uma recarga no meio do "Começar" não troca a tela', async () => {
  const memory = memoryRepo()
  const openPeriod = memory.repo.openPeriod
  const slow = deferred()
  let calls = 0
  memory.repo.openPeriod = async (id, from) => {
    if (++calls === 2) await slow.promise
    return openPeriod(id, from)
  }
  await open(memory)
  await click('Treinar')
  await click('Caminhar')
  await click('Começar')
  window.dispatchEvent(new Event('focus'))
  await wait(200)
  expect(text()).toContain('Comece com até 3 essenciais')
  expect([document.querySelector('.habits'), ring()]).toEqual([null, undefined])
  await act(async () => slow.release())
  await wait()
  expect(ring()).toBe('0/2')
})

it('"Começar" tocado de novo enquanto a tela recarrega não duplica', async () => {
  const memory = await open(memoryRepo())
  await click('Treinar')
  const read = memory.repo.read
  const slow = deferred()
  memory.repo.read = async (day) => (await slow.promise, read(day))
  const start = button('Começar')
  await act(async () => start.click())
  await wait()
  await act(async () => start.click())
  await wait()
  await act(async () => slow.release())
  await wait()
  expect(memory.db.items).toHaveLength(1)
})

it('sem nenhum item para mostrar, oferece adicionar', async () => {
  await open(memoryRepo({ items: [item('x', { active: false })] }))
  expect(text()).toContain('Nada por aqui ainda.')
  await click('Adicionar')
  expect([...document.querySelectorAll('h2')].map((e) => e.textContent)).toEqual(['Essenciais', 'Sugeridos', 'A reduzir'])
})
