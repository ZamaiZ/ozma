import { expect, it } from 'vitest'
import { essentialIdsOn, essentialsFull, planEssentialChange, type Period } from '../../src/features/day/domain/essentials'
import { checkItem, compareItems, type Item } from '../../src/features/day/domain/item'
import { buildToday, progress, withCheck, type DayRecords } from '../../src/features/day/domain/today'
import { addDays, appDay } from '../../src/shared/lib/day'

const TODAY = '2026-12-28'
const item = (id: string, over: Partial<Item> = {}): Item => ({ id, kind: 'do', title: `Título ${id}`, nickname: null, block: 'morning', time: null, position: 0, active: true, ...over })
const period = (itemId: string, validFrom = TODAY, validUntil: string | null = null): Period => ({ id: `p-${itemId}`, itemId, validFrom, validUntil })
const records = (over: Partial<DayRecords> = {}): DayRecords => ({ items: [], periods: [], checked: [], used: [], ...over })

it('o dia vira às 04:00 de São Paulo', () => {
  expect(appDay(new Date('2026-12-29T06:59:00Z'))).toBe('2026-12-28')
  expect(appDay(new Date('2026-12-29T07:00:00Z'))).toBe('2026-12-29')
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
  expect(addDays('2027-01-01', -1)).toBe('2026-12-31')
})

it('trocar essencial vale amanhã, e no primeiro dia vale hoje', () => {
  const add = { itemId: 'b', essential: true }
  expect(planEssentialChange([], add, TODAY)).toEqual({ type: 'open', itemId: 'b', validFrom: TODAY })
  const old = [period('a', '2026-12-20')]
  expect(planEssentialChange(old, add, TODAY)).toEqual({ type: 'open', itemId: 'b', validFrom: '2026-12-29' })
  expect(planEssentialChange(old, { itemId: 'a', essential: false }, TODAY)).toEqual({ type: 'close', periodId: 'p-a', validUntil: '2026-12-29' })
  // saiu e voltou no mesmo dia: o período antigo continua
  expect(planEssentialChange([period('a', '2026-12-20', '2026-12-29')], { itemId: 'a', essential: true }, TODAY)).toEqual({ type: 'reopen', periodId: 'p-a' })
  // no primeiro dia sai hoje mesmo, sem deixar histórico
  expect(planEssentialChange([period('a')], { itemId: 'a', essential: false }, TODAY)).toEqual({ type: 'close', periodId: 'p-a', validUntil: TODAY })
  expect(planEssentialChange(old, { itemId: 'a', essential: true }, TODAY)).toEqual({ type: 'none' })
  expect(essentialIdsOn([period('a', TODAY, TODAY)], TODAY).size).toBe(0)
})

it('cheio quando algum dia a partir dali já tem 3', () => {
  const two = [period('a', '2026-12-01'), period('b', '2026-12-01')]
  expect(essentialsFull(two, TODAY)).toBe(false)
  expect(essentialsFull([...two, period('c', '2026-12-30')], TODAY)).toBe(true)
  // o que sai amanhã não conta a partir de amanhã
  expect(essentialsFull([...two, period('c', '2026-12-01', '2026-12-29')], '2026-12-29')).toBe(false)
  expect(essentialsFull([...two, period('c', '2026-12-01', '2026-12-29')], TODAY)).toBe(true)
})

it('essencial sai da lista de sugeridos; arquivado só aparece enquanto ainda é essencial', () => {
  const view = buildToday(
    records({
      items: [item('a'), item('b'), item('c', { active: false }), item('d', { active: false })],
      periods: [period('a'), period('c', '2026-12-01', '2026-12-29')],
      checked: ['b'],
    }),
    TODAY,
  )
  expect(view.essentials.map((r) => r.id)).toEqual(['a', 'c'])
  expect(view.suggested.map((r) => [r.id, r.done])).toEqual([['b', true]])
})

it('a ordem é período, horário (sem horário no fim) e posição', () => {
  const list = [item('n', { block: 'night' }), item('semhora', { position: 0 }), item('tarde', { block: 'afternoon' }), item('cedo', { time: '07:00', position: 9 }), item('depois', { position: 1 })]
  expect([...list].sort(compareItems).map((i) => i.id)).toEqual(['cedo', 'semhora', 'depois', 'tarde', 'n'])
})

it('a reduzir leva só o apelido', () => {
  const view = buildToday(
    records({ items: [item('r', { kind: 'reduce', title: 'Nome-Real', nickname: 'Apelido', block: null }), item('velho', { kind: 'reduce', nickname: 'Saiu', active: false })], used: ['r', null, 'r', 'velho'] }),
    TODAY,
  )
  expect(view.reduce).toEqual([{ id: 'r', label: 'Apelido', uses: 2 }])
  expect(view.reduce[0]).not.toHaveProperty('title')
  expect(JSON.stringify(view)).not.toContain('Nome-Real')
})

it('progresso conta só essenciais', () => {
  const view = buildToday(records({ items: [item('a'), item('b'), item('c')], periods: [period('a'), period('b')], checked: ['a', 'c'] }), TODAY)
  expect(progress(view)).toEqual({ done: 1, total: 2 })
  expect(progress(withCheck(view, 'b', true))).toEqual({ done: 2, total: 2 })
  expect(progress(withCheck(view, 'a', false))).toEqual({ done: 0, total: 2 })
  expect(withCheck(view, 'c', false).suggested[0].done).toBe(false)
})

it('sem nenhum item, mesmo arquivado, é o primeiro acesso', () => {
  expect(buildToday(records(), TODAY).firstAccess).toBe(true)
  expect(buildToday(records({ items: [item('a', { active: false })] }), TODAY).firstAccess).toBe(false)
})

it('item incompleto explica o que falta', () => {
  const draft = { kind: 'do' as const, title: 'Ler', nickname: null, block: 'night' as const, time: null }
  expect(checkItem(draft)).toBeNull()
  expect(checkItem({ ...draft, title: '  ' })).toBe('Dê um nome.')
  expect(checkItem({ ...draft, title: 'x'.repeat(61) })).toBe('Use até 60 caracteres.')
  expect(checkItem({ ...draft, block: null })).toBe('Escolha o período do dia.')
  expect(checkItem({ ...draft, time: '25:00' })).toBe('Horário inválido.')
  expect(checkItem({ ...draft, kind: 'reduce', nickname: ' ' })).toBe('Dê um apelido: é o que aparece nas telas.')
  expect(checkItem({ ...draft, kind: 'reduce', nickname: 'x'.repeat(25) })).toBe('O apelido tem até 24 caracteres.')
})
