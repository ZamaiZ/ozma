// @vitest-environment jsdom
import { act, createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Passkey, Profile } from '../../src/features/auth/application/ports'
import { ageOn } from '../../src/features/auth/domain/profile'
import AccountPage from '../../src/features/auth/presentation/AccountPage'
import { AuthProvider } from '../../src/features/auth/presentation/context'
import { localDay } from '../../src/shared/lib/day'
import { Motion } from '../../src/shared/motion/Motion'
import { ToastProvider } from '../../src/shared/overlay/Toast'
import { button, buttons, click, field, setupDom, text, type, wait } from './screen'

setupDom()

const full: Profile = { name: 'Ana Souza', birthDate: '1990-03-10', heightCm: 173 }
const key = (id: string, name: string): Passkey => ({ id, name, createdAt: '2026-01-05T12:00:00Z', lastUsedAt: null })

let root: ReturnType<typeof createRoot> | null = null

beforeEach(() => Object.assign(window, { PublicKeyCredential: class {} }))
afterEach(() => {
  act(() => root?.unmount())
  root = null
  document.body.innerHTML = ''
})

async function open(profile: Profile = full) {
  let stored = profile
  const gateway = {
    session: async () => ({ userId: 'u', email: 'ana@example.test' }),
    signOut: vi.fn(async () => {}),
    passkeys: { list: async () => [key('a', 'Celular'), key('b', 'Notebook')], register: async () => {}, rename: async () => {}, remove: async () => {} },
  }
  const profiles = {
    load: async () => stored,
    save: vi.fn(async (next: Profile) => void (stored = next)),
    wipe: vi.fn(async () => {}),
    watch: () => () => {},
  }
  root = createRoot(document.body.appendChild(document.createElement('div')))
  const tree = h(Motion, {
    load: () => Promise.reject(new Error('sem animação')),
    children: h(ToastProvider, null, h(AuthProvider, { gateway: gateway as never, profiles, exportParts: async () => ({}), children: h(AccountPage) })),
  })
  await act(async () => root!.render(tree))
  await wait()
  return { gateway, profiles }
}

const dialog = (title: string) =>
  [...document.querySelectorAll('[role="dialog"]')].find((d) => d.querySelector('h2')?.textContent === title && (d.parentElement as HTMLElement).style.pointerEvents !== 'none')

it('o cartão mostra quem é, com os três anéis cheios', async () => {
  await open()
  const age = ageOn('1990-03-10', localDay(new Date()))
  expect(text()).toContain('Ana Souza')
  expect(text()).toContain('ana@example.test')
  expect(text()).toContain(`${age} anos`)
  expect(text()).toContain('1,73 m')
  expect(text()).toContain('AS')
  expect(document.querySelector('[aria-label="Perfil: 3 de 3 preenchidos"]')).not.toBeNull()
  expect(document.querySelectorAll('.id-ring[data-on]')).toHaveLength(3)
})

it('o que falta vira um atalho que abre a gaveta naquele campo', async () => {
  await open({ name: 'Ana', birthDate: '1990-03-10', heightCm: null })
  expect(document.querySelectorAll('.id-ring[data-on]')).toHaveLength(2)
  await click('Adicionar altura')
  expect(dialog('Editar perfil')).toBeDefined()
  expect(document.activeElement).toBe(field('Altura (m)'))
})

it('editar o perfil salva, fecha a gaveta e atualiza o cartão', async () => {
  const { profiles } = await open()
  await click('Editar perfil')
  expect((field('Data de nascimento') as HTMLInputElement).value).toBe('10/03/1990')
  await type('Altura (m)', '181')
  await click('Salvar perfil')
  expect(profiles.save).toHaveBeenCalledWith({ ...full, heightCm: 181 })
  expect(dialog('Editar perfil')).toBeUndefined()
  expect(text()).toContain('1,81 m')
})

it('fechar a gaveta com mudança pede para confirmar', async () => {
  const { profiles } = await open()
  await click('Editar perfil')
  await type('Nome', 'Outra')
  await click('Fechar')
  expect(dialog('Editar perfil')).toBeDefined()
  await click('Descartar')
  expect(dialog('Editar perfil')).toBeUndefined()
  expect(profiles.save).not.toHaveBeenCalled()
})

it('senha e chaves abrem gavetas; a linha conta as chaves', async () => {
  await open()
  await click('Senha')
  expect(dialog('Trocar senha')).toBeDefined()
  expect(text()).toContain('Senha atual')
  await click('Fechar')
  expect(button('Chaves de acesso').textContent).toContain('2')
  await click('Chaves de acesso')
  expect(dialog('Chaves de acesso')).toBeDefined()
  expect(text()).toContain('Notebook')
  expect(button('Adicionar chave de acesso')).toBeDefined()
})

it('sem suporte a chaves a linha explica e não abre nada', async () => {
  delete (window as { PublicKeyCredential?: unknown }).PublicKeyCredential
  await open()
  expect(text()).toContain('Este navegador não oferece chaves de acesso.')
  expect(buttons().some((b) => b.textContent?.includes('Chaves de acesso'))).toBe(false)
})

it('apagar os dados confirma antes e sai', async () => {
  const { gateway, profiles } = await open()
  await click('Apagar os dados e sair')
  expect(profiles.wipe).not.toHaveBeenCalled()
  await click('Apagar e sair')
  expect(profiles.wipe).toHaveBeenCalled()
  expect(gateway.signOut).toHaveBeenCalled()
})

it('Créditos conta de onde vem a figura, com as licenças', async () => {
  await open()
  await click('Créditos')
  const panel = dialog('Créditos')!
  expect(panel.textContent).toContain(
    'Figura do corpo (imagens e modelo 3D) feita a partir de BodyParts3D, © DBCLS, CC BY-SA 2.1 JP, e de Z-Anatomy, CC BY-SA 4.0. O que foi gerado é compartilhado sob CC BY-SA 4.0.',
  )
  expect([...panel.querySelectorAll('a')].map((a) => a.getAttribute('href'))).toContain('https://creativecommons.org/licenses/by-sa/2.1/jp/')
})

it('sair', async () => {
  const { gateway } = await open()
  await click('Sair')
  expect(gateway.signOut).toHaveBeenCalled()
})
