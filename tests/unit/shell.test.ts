import { expect, it } from 'vitest'
import { available, initials, MENU, READY, sidebarGroups, TABS } from '../../src/app/shell/nav'
import { displacementAt } from '../../src/shared/ui/refraction'

const labels = (ready?: string[]) => available(TABS, ready).map((t) => t.label)

it('só aparece o que já tem tela', () => {
  expect(labels()).toEqual(['Hoje', 'Treino', 'Refeições'])
  expect(labels(['/'])).toEqual(['Hoje'])
  expect(available(MENU).map((t) => t.label)).toEqual(['Rotina', 'Conta'])
  expect(READY).toEqual(['/', '/treino', '/rotina', '/conta', '/refeicoes'])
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

it('a barra agrupa o que já tem tela, sem Conta e sem grupo vazio', () => {
  const view = (ready?: string[]) => sidebarGroups(ready).map((g) => [g.label, g.items.map((i) => i.label)])
  expect(view()).toEqual([
    ['Dia', ['Hoje', 'Treino', 'Refeições']],
    ['Gestão', ['Rotina']],
  ])
  expect(view(['/'])).toEqual([['Dia', ['Hoje']]])
  expect(view([...TABS, ...MENU].map((i) => i.to))).toEqual([
    ['Dia', ['Hoje', 'Treino', 'Refeições', 'Jornada']],
    ['Gestão', ['Rotina', 'Fichas', 'Catálogo', 'Ajustes']],
  ])
})
