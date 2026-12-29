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

const entry = (title: string, essential = false, over: Partial<ItemDraft> = {}) => ({ key: title, draft: draft(title, over), essential })

it('quarto essencial é recusado antes de criar o item', async () => {
  const { service, repo } = setup(three())
  await expect(service.saveMany([entry('Sugerido'), entry('Quarto', true)])).rejects.toThrow('São no máximo 3 essenciais.')
  expect(await repo.items()).toHaveLength(3)
})

it('trocar um essencial vale a partir de amanhã', async () => {
  const { service, db } = setup(three())
  expect(await service.saveItem('a', draft('A'), false)).toBe('tomorrow')
  expect(await service.saveMany([entry('  Novo  ', true)])).toMatchObject({ tomorrow: true, error: null })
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
  expect(await service.saveMany([entry('Real', true, { kind: 'reduce', nickname: ' Ap ', block: 'night', time: '22:00' })])).toEqual({ saved: ['Real'], error: null, tomorrow: false })
  expect(db.items[0]).toMatchObject({ kind: 'reduce', nickname: 'Ap', block: null, time: null })
  expect(db.periods).toEqual([])
  await expect(service.saveMany([entry('ok'), entry('')])).rejects.toThrow('Dê um nome.')
  expect(db.items).toHaveLength(1)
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

it('salvar em massa no primeiro dia cria os itens na ordem, com os essenciais valendo hoje', async () => {
  const { service, db } = setup()
  const four = ['A', 'B', 'C', 'D'].map((t) => entry(t, true))
  await expect(service.saveMany(four)).rejects.toThrow('São no máximo 3 essenciais.')
  expect(db.items).toEqual([])
  expect(await service.saveMany([...four.slice(0, 3), entry('E')])).toEqual({ saved: ['A', 'B', 'C', 'E'], error: null, tomorrow: false })
  expect(db.items.map((i) => [i.title, i.position])).toEqual([['A', 0], ['B', 1], ['C', 2], ['E', 3]])
  expect(essentialIdsOn(db.periods, TODAY).size).toBe(3)
})

it('falha no meio devolve o que salvou e não deixa item pela metade', async () => {
  const { service, repo, db } = setup()
  const openPeriod = repo.openPeriod
  let calls = 0
  repo.openPeriod = async (id, from) => {
    if (++calls === 2) throw new Error('sem rede')
    return openPeriod(id, from)
  }
  const result = await service.saveMany([entry('A', true), entry('B', true), entry('C')])
  expect(result).toMatchObject({ saved: ['A'], error: new Error('sem rede') })
  expect(db.items.map((i) => i.title)).toEqual(['A'])
})

it('a lista avisa a troca que só vale amanhã', async () => {
  const { service } = setup({ items: [item('a'), item('b'), item('c')], periods: [period('a', '2026-12-01'), period('b', TOMORROW), period('c', '2026-12-01', TOMORROW)] })
  expect((await service.list()).map((i) => [i.id, i.essential, i.change])).toEqual([['a', true, null], ['b', true, 'enters'], ['c', false, 'leaves']])
})

it('reordenar grava só as posições que mudaram', async () => {
  const { service, repo } = setup({ items: [item('a', { position: 0 }), item('b', { position: 1 }), item('c', { position: 2 })] })
  const written: string[] = []
  const update = repo.updateItem
  repo.updateItem = async (id, patch) => (written.push(id), update(id, patch))
  await service.reorder(['b', 'a', 'c'])
  expect(written).toEqual(['b', 'a'])
  expect((await service.list()).map((i) => i.id)).toEqual(['b', 'a', 'c'])
})

it('o histórico conta a partir do dia em que o item foi criado', async () => {
  const { service } = setup({ items: [item('a')] })
  await service.setDone('a', TODAY, true)
  const history = await service.history({ id: 'a', kind: 'do' })
  expect([history.marked, history.counted, history.total]).toEqual([1, 1, 1])
})
