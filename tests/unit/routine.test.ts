// @vitest-environment jsdom
import { act, createElement as h } from 'react'
import { afterEach, beforeAll, expect, it, vi } from 'vitest'
import RoutinePage from '../../src/features/day/presentation/routine/RoutinePage'
import '../../src/features/day/presentation/routine/Composer'
import { item, memoryRepo, period } from './dayFakes'
import { button, click, field, mount, setupDom, text, type, unmount, wait } from './screen'

beforeAll(setupDom)
afterEach(unmount)

const three = () => ({ items: ['a', 'b', 'c'].map((id, position) => item(id, { position })), periods: ['a', 'b', 'c'].map((id) => period(id, '2026-12-01')) })
const open = async (memory = memoryRepo(three())) => (await mount(memory, h(RoutinePage)), memory)

const card = (name: string) => [...document.querySelectorAll('section')].find((s) => s.querySelector('h2')?.textContent === name)!
const lines = (name: string) => [...card(name).querySelectorAll('.line-title')].map((e) => e.textContent)
const dialog = () => document.querySelector('[role="dialog"]')
const vacancies = () => card('Essenciais').querySelectorAll('.vacancy').length

it('separa em três cartões, mostra as vagas e só o apelido do que é a reduzir', async () => {
  const items = [item('a'), item('s', { block: 'night', time: '22:00' }), item('r', { kind: 'reduce', title: 'Nome-Real', nickname: 'Apelido', block: null })]
  await open(memoryRepo({ items, periods: [period('a', '2026-12-01')] }))
  expect([lines('Essenciais'), lines('Sugeridos'), lines('A reduzir')]).toEqual([['Hábito a'], ['Hábito s'], ['Apelido']])
  expect(vacancies()).toBe(2)
  expect(card('Sugeridos').textContent).toContain('22:00')
  expect(text()).not.toContain('Nome-Real')
})

it('tocar numa linha abre o detalhe com o histórico', async () => {
  const memory = memoryRepo(three())
  memory.db.checks.add('2026-12-28:a')
  memory.db.checks.add('2026-12-27:a')
  memory.db.created.set('a', '2026-12-26T12:00:00Z')
  await open(memory)
  await click('Hábito a')
  expect(dialog()?.textContent).toContain('2 de 3')
  expect(dialog()?.querySelectorAll('.dots li')).toHaveLength(30)
  expect(dialog()?.querySelectorAll('.dots li[data-level="1"]')).toHaveLength(2)
})

it('o detalhe de algo a reduzir mostra o que veio antes, sem o nome real', async () => {
  const memory = memoryRepo({ items: [item('r', { kind: 'reduce', title: 'Nome-Real', nickname: 'Apelido', block: null })] })
  memory.db.uses.push({ id: 'u1', itemId: 'r', day: '2026-12-28', trigger: 'boredom', note: null })
  await open(memory)
  await click('Apelido')
  expect(dialog()?.textContent).toContain('Tédio')
  expect(dialog()?.textContent).not.toContain('Nome-Real')
  await click('Editar')
  expect(field('Nome').value).toBe('Nome-Real')
})

it('trocar um essencial na edição avisa que vale amanhã e marca a linha', async () => {
  const memory = await open()
  await click('Hábito a')
  await click('Editar')
  await click('Sugerido')
  await click('Salvar')
  expect(text()).toContain('Vale a partir de amanhã.')
  expect(memory.db.periods.find((p) => p.itemId === 'a')?.validUntil).toBe('2026-12-29')
  expect(card('Sugeridos').textContent).toContain('Sai de Hoje amanhã')
})

it('a edição não transforma hábito em "a reduzir", e pergunta antes de descartar', async () => {
  const memory = await open()
  await click('Hábito a')
  await click('Editar')
  expect([...document.querySelectorAll('.choice button')].map((b) => b.textContent)).not.toContain('A reduzir')
  await type('Nome', 'Outro nome')
  const closeTop = [...document.querySelectorAll<HTMLButtonElement>('[aria-label="Fechar"]')].at(-1)!
  await act(async () => closeTop.click())
  await wait()
  expect(text()).toContain('Descartar alterações?')
  await click('Descartar')
  await wait(400)
  expect(memory.db.items.find((i) => i.id === 'a')?.title).toBe('Hábito a')
})

it('excluir arquiva, avisa e o "Desfazer" devolve; dois toques não quebram o desfazer', async () => {
  const memory = await open()
  await click('Hábito a')
  const trash = button('Excluir')
  await act(async () => trash.click())
  await act(async () => trash.click())
  await wait(400)
  expect(dialog()).toBeNull()
  expect(memory.db.items.find((i) => i.id === 'a')?.active).toBe(false)
  expect(text()).toContain('Removido. Sai de Hoje amanhã.')
  expect(lines('Essenciais')).toEqual(['Hábito b', 'Hábito c'])
  await click('Desfazer')
  expect(memory.db.items.find((i) => i.id === 'a')?.active).toBe(true)
  expect(memory.db.periods.find((p) => p.itemId === 'a')?.validUntil).toBeNull()
  expect(lines('Essenciais')).toContain('Hábito a')
})

it('a vaga aberta leva à gaveta em essencial, e o que salvar aparece na tela', async () => {
  await open(memoryRepo())
  await click('Essencial vago')
  expect(button('Essencial').getAttribute('aria-pressed')).toBe('true')
  await type('Nome', 'Meditar')
  await click('Salvar')
  await wait(400)
  expect(lines('Essenciais')).toEqual(['Meditar'])
  expect(vacancies()).toBe(2)
})

it('erro ao carregar mostra "Tentar de novo"', async () => {
  const memory = memoryRepo(three())
  const items = memory.repo.items
  memory.repo.items = async () => {
    throw new TypeError('Failed to fetch')
  }
  await open(memory)
  expect(text()).toContain('Não foi possível carregar os itens.')
  memory.repo.items = items
  await click('Tentar de novo')
  expect(lines('Essenciais')).toHaveLength(3)
})

it('editar e depois criar não repete chave entre as gavetas', async () => {
  const errors = vi.spyOn(console, 'error')
  await open()
  await click('Hábito a')
  await click('Editar')
  await click('Novo')
  expect(errors.mock.calls.filter((c) => String(c[0]).includes('same key'))).toEqual([])
  errors.mockRestore()
})
