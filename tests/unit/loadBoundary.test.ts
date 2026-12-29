// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { LoadBoundary } from '../../src/app/LoadBoundary'

it('uma tela que não carrega vira um aviso com botão de recarregar, não uma página em branco', async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const host = document.createElement('div')
  const Broken = () => {
    throw new Error('Failed to fetch dynamically imported module')
  }
  const root = createRoot(host, { onCaughtError: () => {} })
  await act(async () => root.render(createElement(LoadBoundary, null, createElement(Broken))))
  expect(host.textContent).toContain('Não foi possível carregar esta tela.')
  expect(host.querySelector('button')?.textContent).toBe('Recarregar')
  act(() => root.unmount())
})
