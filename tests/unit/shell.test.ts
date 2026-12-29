import { expect, it } from 'vitest'
import { availableAt, initials, MENU, sidebarGroups, TABS } from '../../src/app/shell/nav'
import { displacementAt } from '../../src/shared/ui/refraction'

const labels = (d: number) => availableAt(TABS, d).map((t) => t.label)

it('só aparece o que já foi entregue', () => {
  expect(labels(1)).toEqual(['Hoje'])
  expect(labels(2)).toEqual(['Hoje', 'Refeições', 'Jornada'])
  expect(labels(3)).toEqual(['Hoje', 'Treino', 'Refeições', 'Jornada'])
  expect(availableAt(MENU, 1).map((t) => t.label)).toEqual(['Rotina', 'Conta'])
})

it('a lente só desloca na borda', () => {
  expect(displacementAt(150, 32, 300, 64, 32)).toEqual([128, 128])
  const [left] = displacementAt(0, 32, 300, 64, 32)
  const [right] = displacementAt(299, 32, 300, 64, 32)
  const [, top] = displacementAt(150, 0, 300, 64, 32)
  expect(left).toBeGreaterThan(230)
  expect(right).toBeLessThan(26)
  expect(top).toBeGreaterThan(230)
})

it('iniciais saem do e-mail', () => {
  expect(initials('ana.souza@example.test')).toBe('AS')
  expect(initials('ana@example.test')).toBe('AN')
  expect(initials('')).toBe('EU')
})

it('a barra agrupa o que foi entregue, sem Conta e sem grupo vazio', () => {
  const view = (d: number) => sidebarGroups(d).map((g) => [g.label, g.items.map((i) => i.label)])
  expect(view(1)).toEqual([
    ['Dia', ['Hoje']],
    ['Gestão', ['Rotina']],
  ])
  expect(view(4)).toEqual([
    ['Dia', ['Hoje', 'Treino', 'Refeições', 'Jornada']],
    ['Gestão', ['Rotina', 'Planos', 'Pausa', 'Catálogo', 'Ajustes']],
  ])
})
