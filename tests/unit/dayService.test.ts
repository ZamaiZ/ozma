import { expect, it } from 'vitest'
import { DayError } from '../../src/features/day/application/ports'
import { createDayService } from '../../src/features/day/application/dayService'
import { essentialIdsOn } from '../../src/features/day/domain/essentials'
import type { ItemDraft } from '../../src/features/day/domain/item'
import { item, memoryRepo, period } from './dayFakes'

const TODAY = '2026-12-28'
const TOMORROW = '2026-12-29'
const YESTERDAY = '2026-12-27'
const now = () => new Date('2026-12-28T15:00:00Z')
const draft = (title: string, over: Partial<ItemDraft> = {}): ItemDraft => ({ kind: 'do', title, nickname: null, block: 'morning', time: null, ...over })
const three = () => ({ items: [item('a'), item('b'), item('c')], periods: ['a', 'b', 'c'].map((id) => period(id, '2026-12-01')) })
const setup = (seed: Parameters<typeof memoryRepo>[0] = {}) => {
  const memory = memoryRepo(seed)
  return { ...memory, service: createDayService(memory.repo, now) }
}

it('lê hoje e ontem', async () => {
  const { service } = setup()
  expect((await service.read('today')).day).toBe(TODAY)
  expect((await service.read('yesterday')).day).toBe(YESTERDAY)
})

it('anteontem é recusado', async () => {
  const { service, db } = setup({ items: [item('a'), item('r', { kind: 'reduce', nickname: 'x', block: null })] })
  const refused = new DayError('Só dá para editar hoje e ontem.')
  await expect(service.setDone('a', '2026-12-26', true)).rejects.toEqual(refused)
  await expect(service.logUse('r', TOMORROW, 'other', '')).rejects.toEqual(refused)
  await service.setDone('a', YESTERDAY, true)
  await service.setDone('a', YESTERDAY, true)
  expect([...db.checks]).toEqual([`${YESTERDAY}:a`])
  await service.setDone('a', YESTERDAY, false)
  expect(db.checks.size).toBe(0)
})

it('registra o uso com a nota aparada, e desfaz', async () => {
  const { service, db } = setup({ items: [item('r', { kind: 'reduce', nickname: 'x', block: null })] })
  const id = await service.logUse('r', TODAY, 'boredom', '  depois do almoço  ')
  expect(db.uses).toMatchObject([{ itemId: 'r', day: TODAY, trigger: 'boredom', note: 'depois do almoço' }])
  await service.undoUse(id)
  expect(db.uses).toEqual([])
  await expect(service.logUse('r', TODAY, 'other', 'x'.repeat(501))).rejects.toThrow('Use até 500 caracteres.')
})

it('quarto essencial é recusado antes de criar o item', async () => {
  const { service, repo } = setup(three())
  await expect(service.saveItem(null, draft('Quarto'), true)).rejects.toThrow('São no máximo 3 essenciais.')
  expect(await repo.items()).toHaveLength(3)
})

it('trocar um essencial vale a partir de amanhã', async () => {
  const { service, db } = setup(three())
  expect(await service.saveItem('a', draft('A'), false)).toBe('tomorrow')
  expect(await service.saveItem(null, draft('  Novo  '), true)).toBe('tomorrow')
  const made = db.items.at(-1)!
  expect(made).toMatchObject({ title: 'Novo', position: 1 })
  expect(essentialIdsOn(db.periods, TODAY)).toEqual(new Set(['a', 'b', 'c']))
  expect(essentialIdsOn(db.periods, TOMORROW)).toEqual(new Set(['b', 'c', made.id]))
  // a vaga de amanhã já está ocupada: quem saiu não volta
  await expect(service.saveItem('a', draft('A'), true)).rejects.toThrow('São no máximo 3 essenciais.')
})

it('tirar e devolver no mesmo dia não muda nada', async () => {
  const { service, db } = setup(three())
  await service.saveItem('a', draft('A'), false)
  expect(await service.saveItem('a', draft('A'), true)).toBeNull()
  expect(db.periods.find((p) => p.itemId === 'a')?.validUntil).toBeNull()
})

it('item a reduzir guarda só nome e apelido e nunca vira essencial', async () => {
  const { service, db } = setup()
  expect(await service.saveItem(null, draft('Real', { kind: 'reduce', nickname: ' Ap ', block: 'night', time: '22:00' }), true)).toBeNull()
  expect(db.items[0]).toMatchObject({ kind: 'reduce', nickname: 'Ap', block: null, time: null })
  expect(db.periods).toEqual([])
  await expect(service.saveItem(null, draft(''), false)).rejects.toThrow('Dê um nome.')
})

it('arquivar essencial fecha o período amanhã, e o Desfazer reabre', async () => {
  const { service, db } = setup(three())
  const undo = await service.archive('a')
  expect(db.items.find((i) => i.id === 'a')?.active).toBe(false)
  expect(db.periods.find((p) => p.itemId === 'a')?.validUntil).toBe(TOMORROW)
  expect((await service.list()).map((i) => i.id)).toEqual(['b', 'c'])
  await undo()
  expect(db.items.find((i) => i.id === 'a')?.active).toBe(true)
  expect(db.periods.find((p) => p.itemId === 'a')?.validUntil).toBeNull()
})

it('a lista de edição diz quem é essencial daqui em diante', async () => {
  const { service } = setup({ items: [item('a'), item('b', { block: 'night' })], periods: [period('b', TOMORROW)] })
  expect((await service.list()).map((i) => [i.id, i.essential])).toEqual([['a', false], ['b', true]])
})

it('primeiro acesso cria até 3 essenciais valendo hoje', async () => {
  const { service, db } = setup()
  const four = ['A', 'B', 'C', 'D'].map((t) => draft(t))
  await expect(service.start(four)).rejects.toThrow('São no máximo 3 essenciais.')
  expect(db.items).toEqual([])
  await service.start(four.slice(0, 3))
  expect(db.items.map((i) => [i.title, i.position])).toEqual([['A', 0], ['B', 1], ['C', 2]])
  expect(essentialIdsOn(db.periods, TODAY).size).toBe(3)
})

it('se o essencial não gravar, o item novo não fica pela metade', async () => {
  const { service, repo, db } = setup()
  repo.openPeriod = async () => {
    throw new Error('sem rede')
  }
  await expect(service.saveItem(null, draft('A'), true)).rejects.toThrow('sem rede')
  expect(db.items).toEqual([])
})
