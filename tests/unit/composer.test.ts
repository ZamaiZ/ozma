// @vitest-environment jsdom
import { createElement as h } from 'react'
import { afterEach, beforeAll, expect, it } from 'vitest'
import Composer from '../../src/features/day/presentation/routine/Composer'
import type { Group } from '../../src/features/day/presentation/groups'
import { item, memoryRepo, period } from './dayFakes'
import { button, click, field, mount, paste, setupDom, text, type, unmount, wait } from './screen'

beforeAll(setupDom)
afterEach(unmount)

const TODAY = '2026-12-28'
const three = () => ({ items: ['a', 'b', 'c'].map((id, position) => item(id, { position })), periods: ['a', 'b', 'c'].map((id) => period(id, '2026-12-01')) })

let closed = 0
let saved = 0
async function open(memory = memoryRepo(), group?: Group) {
  closed = saved = 0
  await mount(memory, h(Composer, { open: true, group, onClose: () => void closed++, onSaved: () => void saved++ }))
  return memory
}
const tray = () => [...document.querySelectorAll('.tray-item')].map((b) => b.getAttribute('aria-label'))
const title = () => field('Nome').value
const pressed = (label: string) => button(label).getAttribute('aria-pressed')

it('cada item leva as suas especificações e "Salvar 2" cria os dois', async () => {
  const memory = await open()
  expect(button('Salvar').disabled).toBe(true)
  await type('Nome', 'Treinar')
  await click('Essencial')
  await click('Tarde')
  await type('Horário (opcional)', '14:00')
  await click('Adicionar outro')
  await type('Nome', 'Ler')
  await click('Sugerido')
  await click('Noite')
  expect(tray()).toEqual(['Treinar: Pronto', 'Ler: Pronto'])
  await click('Salvar 2')
  expect(memory.db.items.map((i) => [i.title, i.block, i.time])).toEqual([['Treinar', 'afternoon', '14:00'], ['Ler', 'night', null]])
  expect(memory.db.periods.map((p) => p.validFrom)).toEqual([TODAY])
  expect([closed, saved]).toEqual([1, 1])
  expect(text()).toContain('2 itens na rotina.')
})

it('tocar num círculo volta àquele item como estava', async () => {
  await open()
  await type('Nome', 'Treinar')
  await click('Noite')
  await click('Adicionar outro')
  await type('Nome', 'Ler')
  await click('Treinar: Pronto')
  expect([title(), pressed('Noite')]).toEqual(['Treinar', 'true'])
})

it('o incompleto não vai junto e continua na bandeja', async () => {
  const memory = await open()
  await type('Nome', 'Treinar')
  await click('Adicionar outro')
  await click('A reduzir')
  await type('Nome', 'Nome-Real')
  expect(tray()).toEqual(['Treinar: Pronto', 'Item 2: Falta completar'])
  expect(text()).toContain('Dê um apelido')
  await click('Salvar')
  expect(memory.db.items.map((i) => i.title)).toEqual(['Treinar'])
  expect([tray(), closed]).toEqual([['Item 1: Falta completar'], 0])
  await type('Apelido', 'Ap')
  expect(tray()).toEqual(['Ap: Pronto'])
  await click('Salvar')
  expect(memory.db.items.at(-1)).toMatchObject({ kind: 'reduce', nickname: 'Ap', block: null })
  expect(closed).toBe(1)
})

it('sem vaga, "Essencial" fica desligado e explica', async () => {
  await open(memoryRepo(three()), 'essential')
  expect(button('Essencial').disabled).toBe(true)
  expect(pressed('Sugerido')).toBe('true')
  expect(text()).toContain('3 de 3 essenciais')
})

it('a terceira vaga vai para o rascunho, e o próximo nasce sugerido', async () => {
  await open(memoryRepo({ items: three().items.slice(0, 2), periods: three().periods.slice(0, 2) }), 'essential')
  expect([pressed('Essencial'), text().includes('3 de 3 essenciais')]).toEqual(['true', true])
  await type('Nome', 'Meditar')
  await click('Adicionar outro')
  expect([pressed('Sugerido'), button('Essencial').disabled]).toEqual(['true', true])
})

it('uma ideia preenche o item em branco, e a próxima cria outro', async () => {
  await open()
  await click('Treinar')
  expect(title()).toBe('Treinar')
  await click('Meditar')
  expect([title(), tray()]).toEqual(['Meditar', ['Treinar: Pronto', 'Meditar: Pronto']])
  // a ideia usada sai da lista
  expect([...document.querySelectorAll('.idea')].map((e) => e.textContent)).not.toContain('Treinar')
})

it('colar várias linhas no nome cria um item por linha', async () => {
  const memory = await open()
  await paste('Nome', '07:30 Treinar\n- Ler 19h\nMeditar')
  expect(tray()).toEqual(['Treinar: Pronto', 'Ler: Pronto', 'Meditar: Pronto'])
  await click('Salvar 3')
  expect(memory.db.items.map((i) => [i.title, i.block, i.time])).toEqual([['Treinar', 'morning', '07:30'], ['Ler', 'night', '19:00'], ['Meditar', 'morning', null]])
})

it('o botão "Colar lista" abre a caixa e respeita as vagas de essencial', async () => {
  const memory = await open(memoryRepo(), 'essential')
  await click('Colar lista')
  await type('Uma coisa por linha', 'A\nB\nC\nD')
  await click('Adicionar à bandeja')
  expect(tray()).toHaveLength(4)
  await click('Salvar 4')
  expect(memory.db.periods).toHaveLength(3)
})

it('duplicar copia o item e excluir tira só ele', async () => {
  await open()
  await type('Nome', 'Treinar')
  await click('Duplicar')
  expect(tray()).toEqual(['Treinar: Pronto', 'Treinar (cópia): Pronto'])
  await click('Excluir este item')
  expect(tray()).toEqual(['Treinar: Pronto'])
})

it('se só parte salvar, o resto fica na bandeja com o aviso', async () => {
  const memory = memoryRepo()
  const addItem = memory.repo.addItem
  let calls = 0
  memory.repo.addItem = async (draft) => {
    if (++calls === 2) throw new TypeError('Failed to fetch')
    return addItem(draft)
  }
  await open(memory)
  await paste('Nome', 'A\nB\nC')
  await click('Salvar 3')
  expect(memory.db.items.map((i) => i.title)).toEqual(['A'])
  expect(tray()).toEqual(['B: Pronto', 'C: Pronto'])
  expect(text()).toContain('Só parte foi salva.')
  expect([closed, saved]).toEqual([0, 1])
})

it('dois toques em "Salvar" não duplicam', async () => {
  const memory = memoryRepo()
  const addItem = memory.repo.addItem
  let release!: () => void
  const slow = new Promise<void>((r) => (release = r))
  memory.repo.addItem = async (draft) => (await slow, addItem(draft))
  await open(memory)
  await type('Nome', 'A')
  const save = button('Salvar')
  await click('Salvar')
  save.click()
  release()
  await wait()
  expect(memory.db.items).toHaveLength(1)
})

it('fechar em branco fecha; com algo escrito, pergunta antes', async () => {
  await open()
  await click('Fechar')
  expect(closed).toBe(1)
  unmount()
  await open()
  await type('Nome', 'A')
  await click('Fechar')
  expect([closed, text().includes('Descartar o que você começou?')]).toEqual([0, true])
  await click('Descartar')
  expect(closed).toBe(1)
})
