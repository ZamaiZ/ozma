import { expect, it } from 'vitest'
import { essentialSlots, type Period } from '../../src/features/day/domain/essentials'
import { buildHistory } from '../../src/features/day/domain/history'
import { reorderPositions } from '../../src/features/day/domain/order'
import { parseList } from '../../src/features/day/domain/paste'

const TODAY = '2026-12-28'
const period = (itemId: string, validFrom: string, validUntil: string | null = null): Period => ({ id: `p-${itemId}`, itemId, validFrom, validUntil })

it('as vagas de essencial contam o dia mais cheio a partir da data', () => {
  expect(essentialSlots([], TODAY)).toBe(3)
  const two = [period('a', '2026-12-01'), period('b', '2026-12-01')]
  expect(essentialSlots(two, TODAY)).toBe(1)
  expect(essentialSlots([...two, period('c', '2026-12-30')], TODAY)).toBe(0)
  expect(essentialSlots([...two, period('c', '2026-12-01', '2026-12-29')], '2026-12-29')).toBe(1)
})

it('cada linha colada vira um item, sem marcador de lista nem vazios', () => {
  expect(parseList('- Treinar\n\n* Ler 10 páginas\n3) Meditar\r\n  ').map((p) => p.title)).toEqual(['Treinar', 'Ler 10 páginas', 'Meditar'])
  expect(parseList('• Caminhar')).toEqual([{ title: 'Caminhar', block: null, time: null }])
})

it('lê o horário no começo ou no fim e deduz o período', () => {
  expect(parseList('07:30 Treinar\nLer 7h30\nJantar às 19h\n14h - Caminhar\n00:15 Dormir')).toEqual([
    { title: 'Treinar', block: 'morning', time: '07:30' },
    { title: 'Ler', block: 'morning', time: '07:30' },
    { title: 'Jantar', block: 'night', time: '19:00' },
    { title: 'Caminhar', block: 'afternoon', time: '14:00' },
    { title: 'Dormir', block: 'night', time: '00:15' },
  ])
})

it('número que não é horário fica no nome, e o nome é cortado em 60', () => {
  expect(parseList('Beber 2 litros\n25h Nada')).toEqual([
    { title: 'Beber 2 litros', block: null, time: null },
    { title: '25h Nada', block: null, time: null },
  ])
  expect(parseList('x'.repeat(80))[0].title).toHaveLength(60)
})

it('o histórico de um hábito cobre 30 dias e não conta os de antes de ele existir', () => {
  const h = buildHistory('do', { since: '2026-12-26', checks: ['2026-12-25', '2026-12-26', '2026-12-28', '2026-10-01'], uses: [] }, TODAY)
  expect(h.days).toHaveLength(30)
  expect([h.days[0].day, h.days[29].day]).toEqual(['2026-11-29', TODAY])
  expect(h.days.slice(-5).map((d) => [d.count, d.before])).toEqual([
    [0, true],
    [1, false],
    [1, false],
    [0, false],
    [1, false],
  ])
  // o dia 25 foi marcado antes de o item existir (marca de "ontem"): conta
  expect([h.marked, h.counted, h.total, h.triggers]).toEqual([3, 4, 4, []])
})

it('o histórico de algo a reduzir soma os usos e ordena o que veio antes', () => {
  const uses = (['tired', 'boredom', 'boredom', 'anxiety', 'anxiety', 'anxiety', 'other'] as const).map((trigger, i) => ({ day: i < 3 ? '2026-12-27' : TODAY, trigger }))
  const h = buildHistory('reduce', { since: '2026-12-01', checks: [], uses: [...uses, { day: '2026-10-01', trigger: 'tired' }] }, TODAY)
  expect(h.days.slice(-2).map((d) => d.count)).toEqual([3, 4])
  expect([h.marked, h.counted, h.total]).toEqual([2, 28, 8])
  expect(h.triggers).toEqual([
    { trigger: 'anxiety', count: 3 },
    { trigger: 'tired', count: 2 },
    { trigger: 'boredom', count: 2 },
  ])
})

it('reordenar reusa os números que os itens já tinham', () => {
  const items = [{ id: 'a', position: 2 }, { id: 'b', position: 5 }, { id: 'c', position: 9 }, { id: 'x', position: 3 }]
  expect(reorderPositions(items, ['c', 'a', 'b'])).toEqual([
    { id: 'c', position: 2 },
    { id: 'a', position: 5 },
    { id: 'b', position: 9 },
  ])
  expect(reorderPositions(items, ['a', 'b', 'c'])).toEqual([])
  // empatados ganham números diferentes, senão a ordem não grava
  expect(reorderPositions([{ id: 'a', position: 1 }, { id: 'b', position: 1 }], ['b', 'a'])).toEqual([{ id: 'a', position: 2 }])
})
