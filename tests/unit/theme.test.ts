import { expect, it } from 'vitest'
import { readChoice, resolveTheme } from '../../src/shared/theme/theme'

it('escolha salva vale; sistema e valor estranho seguem o aparelho', () => {
  expect(resolveTheme('dark', false)).toBe('dark')
  expect(resolveTheme('system', true)).toBe('dark')
  expect(resolveTheme('system', false)).toBe('light')
  expect(resolveTheme(null, true)).toBe('dark')
  expect(resolveTheme('roxo', false)).toBe('light')
})

it('armazenamento bloqueado não quebra', () => {
  expect(readChoice({ getItem: () => { throw new Error('blocked') } })).toBeNull()
})

it('o "sistema" salvo antes conta como sem escolha', () => {
  expect(readChoice({ getItem: () => 'system' })).toBeNull()
  expect(readChoice({ getItem: () => 'dark' })).toBe('dark')
})
