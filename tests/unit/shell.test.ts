import { expect, it } from 'vitest'
import { availableAt, initials, MENU, TABS } from '../../src/app/shell/nav'
import { greeting } from '../../src/shared/lib/greeting'
import { displacementAt } from '../../src/shared/ui/refraction'

const labels = (d: number) => availableAt(TABS, d).map((t) => t.label)

it('só aparece o que já foi entregue', () => {
  expect(labels(1)).toEqual(['Hoje'])
  expect(labels(2)).toEqual(['Hoje', 'Refeições', 'Jornada'])
  expect(labels(3)).toEqual(['Hoje', 'Treino', 'Refeições', 'Jornada'])
  expect(availableAt(MENU, 1).map((t) => t.label)).toEqual(['Conta'])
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

it('saudação segue a hora', () => {
  expect([4, 5, 11, 12, 17, 18].map(greeting)).toEqual(['Boa noite', 'Bom dia', 'Bom dia', 'Boa tarde', 'Boa tarde', 'Boa noite'])
})

it('iniciais saem do e-mail', () => {
  expect(initials('ana.souza@example.test')).toBe('AS')
  expect(initials('ana@example.test')).toBe('AN')
  expect(initials('')).toBe('EU')
})
