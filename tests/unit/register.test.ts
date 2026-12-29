// @vitest-environment jsdom
import { act, createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { expect, it } from 'vitest'
import { AuthProvider } from '../../src/features/auth/presentation/context'
import RegisterPage from '../../src/features/auth/presentation/RegisterPage'

it('com o app já tendo dono, quem foi liberado ainda vê o formulário: quem barra é o banco', async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  const gateway = { signupOpen: async () => false } as never
  const host = document.createElement('div')
  const root = createRoot(host)
  await act(async () => root.render(h(MemoryRouter, null, h(AuthProvider, { gateway, profiles: {} as never, exportParts: async () => ({}), children: h(RegisterPage) }))))
  expect(host.querySelector('input[type="email"]')).not.toBeNull()
  expect(host.textContent).toContain('Só e-mails liberados conseguem criar a conta.')
  act(() => root.unmount())
})
