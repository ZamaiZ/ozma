// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { act, createElement as h, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeAll, expect, it } from 'vitest'
import { AccountMenu } from '../../src/app/shell/AccountMenu'
import { Sidebar } from '../../src/app/shell/Sidebar'
import type { AuthGateway, ProfileRepository } from '../../src/features/auth/application/ports'
import { AuthProvider } from '../../src/features/auth/presentation/context'
import { Motion } from '../../src/shared/motion/Motion'
import { ToastProvider } from '../../src/shared/overlay/Toast'
import { ThemeSwitch } from '../../src/shared/theme/ThemeSwitch'

beforeAll(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  // movimento reduzido: o tema troca direto, sem transição
  window.matchMedia = ((q: string) => ({ matches: q.includes('reduced-motion'), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as never
})

let root: ReturnType<typeof createRoot>
afterEach(() => {
  act(() => root.unmount())
  document.body.innerHTML = ''
})

const wait = (ms = 30) => act(async () => new Promise((r) => setTimeout(r, ms)))
const mount = async (node: ReactNode) => {
  root = createRoot(document.body.appendChild(document.createElement('div')))
  await act(async () => root.render(node))
  await wait()
}
const $ = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!
const click = async (selector: string) => {
  await act(async () => $(selector).click())
  await wait()
}

it('o interruptor alterna entre claro e escuro e grava a escolha', async () => {
  await mount(h(ThemeSwitch))
  expect($('[role="switch"]').getAttribute('aria-checked')).toBe('false')
  await click('[role="switch"]')
  expect($('[role="switch"]').getAttribute('aria-checked')).toBe('true')
  expect(document.documentElement.dataset.theme).toBe('dark')
  expect(localStorage.getItem('ozma-theme')).toBe('dark')
})

const EMAIL = 'ana.souza@example.test'
let signedOut = 0

const named = (name: string) => async () => ({ name, birthDate: null, heightCm: null })

const menu = (load = named('Ana Souza'), path = '/') => {
  const gateway = {} as AuthGateway
  const profiles = { load, watch: () => () => {} } as unknown as ProfileRepository
  const tree = h(AccountMenu, { email: EMAIL, collapsed: false, onSignOut: () => void signedOut++ })
  return mount(h(MemoryRouter, { initialEntries: [path] }, h(Motion, { load: () => Promise.reject(new Error('sem animação')), children: h(ToastProvider, null, h(AuthProvider, { gateway, profiles, exportParts: async () => ({}), children: tree })) })))
}
const pop = () => document.querySelector('.sb-pop')
const item = (text: string) => [...document.querySelectorAll<HTMLElement>('.sb-pop a, .sb-pop button')].find((el) => el.textContent?.includes(text))!
const press = async (target: EventTarget, event: Event) => {
  await act(async () => void target.dispatchEvent(event))
  await wait()
}

it('mostra o nome do perfil; sem nome, o e-mail', async () => {
  await menu()
  expect($('.sb-who').textContent).toContain('Ana Souza')
  expect($('.sb-who .avatar').textContent).toBe('AS')
  act(() => root.unmount())
  document.body.innerHTML = ''
  await menu(named(''))
  expect($('.sb-who b').textContent).toBe(EMAIL)
  expect($('.sb-who b').getAttribute('title')).toBe(EMAIL)
})

it('perfil que não carrega: mostra o e-mail e sair funciona', async () => {
  signedOut = 0
  await menu(() => Promise.reject(new Error('sem rede')))
  expect($('.sb-who b').textContent).toBe(EMAIL)
  await click('.sb-who')
  await act(async () => item('Sair').click())
  expect(signedOut).toBe(1)
})

it('abre com os itens na ordem e o foco entra no popover', async () => {
  await menu()
  await click('.sb-who')
  expect($('.sb-who').getAttribute('aria-expanded')).toBe('true')
  const text = pop()!.textContent!
  const order = ['Ana Souza', 'Tema', 'Conta e dados', 'Alterar senha', 'Sair'].map((t) => text.indexOf(t))
  expect(order.every((at, i) => at >= 0 && (i === 0 || at > order[i - 1]))).toBe(true)
  expect(pop()!.contains(document.activeElement)).toBe(true)
  expect(item('Conta e dados').getAttribute('href')).toBe('/conta')
})

it('fecha com Esc (devolvendo o foco) e com toque fora', async () => {
  await menu()
  await click('.sb-who')
  await press(document, new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  expect(pop()).toBeNull()
  expect(document.activeElement).toBe($('.sb-who'))
  await click('.sb-who')
  await press(document.body, new Event('pointerdown', { bubbles: true }))
  expect(pop()).toBeNull()
})

it('voltar fecha o popover e devolve o foco', async () => {
  await menu()
  await click('.sb-who')
  await act(async () => window.history.back())
  await wait(100)
  expect(pop()).toBeNull()
  expect(document.activeElement).toBe($('.sb-who'))
})

it('já em /conta, "Conta e dados" só fecha e devolve o foco', async () => {
  await menu(named('Ana Souza'), '/conta')
  await click('.sb-who')
  await act(async () => item('Conta e dados').click())
  await wait()
  expect(pop()).toBeNull()
  expect(document.activeElement).toBe($('.sb-who'))
})

it('alterar senha abre o painel e, ao fechar, o foco volta ao perfil', async () => {
  await menu()
  await click('.sb-who')
  await act(async () => item('Alterar senha').click())
  await wait()
  expect(pop()).toBeNull()
  expect($('[aria-modal="true"]').textContent).toContain('Senha atual')
  await click('[aria-label="Fechar"]')
  await wait(100)
  expect(document.activeElement).toBe($('.sb-who'))
})

const bar = (collapsed: boolean, onToggle = () => {}) => {
  const profiles = { load: named(''), watch: () => () => {} } as unknown as ProfileRepository
  const tree = h(Sidebar, { collapsed, onToggle, email: EMAIL, onSignOut: () => {} })
  return mount(h(MemoryRouter, null, h(Motion, { load: () => Promise.reject(new Error('sem animação')), children: h(ToastProvider, null, h(AuthProvider, { gateway: {} as AuthGateway, profiles, exportParts: async () => ({}), children: tree })) })))
}

it('a lista tem só as telas entregues, sob o rótulo do grupo', async () => {
  await bar(false)
  expect([...document.querySelectorAll('nav[aria-label="Navegação"] a')].map((a) => a.textContent)).toEqual(['Hoje', 'Treino', 'Refeições', 'Rotina'])
  expect([...document.querySelectorAll('nav h2')].map((h) => h.textContent)).toEqual(['Dia', 'Gestão'])
  expect(document.body.textContent).not.toContain('Sair')
})

it('a costura diz o que faz e recolhe', async () => {
  let toggled = 0
  await bar(false, () => void toggled++)
  expect($('.sb-toggle').getAttribute('aria-label')).toBe('Recolher menu')
  expect($('.sb-toggle').getAttribute('aria-expanded')).toBe('true')
  await click('.sb-toggle')
  expect(toggled).toBe(1)
  act(() => root.unmount())
  document.body.innerHTML = ''
  await bar(true)
  expect($('.sb-toggle').getAttribute('aria-label')).toBe('Expandir menu')
  expect($('.sb-toggle').getAttribute('aria-expanded')).toBe('false')
  expect($('nav a').getAttribute('aria-label')).toBe('Hoje')
})

it('o botão do perfil diz de quem é a conta', async () => {
  await menu()
  expect($('.sb-who').getAttribute('aria-label')).toBe('Ana Souza, conta e preferências')
})

it('a dica só abre por hover onde há ponteiro; pelo teclado, sempre', () => {
  const style = document.head.appendChild(document.createElement('style'))
  style.textContent = readFileSync('src/app/shell/sidebar.css', 'utf8')
  const rules: { selector: string; content: string; media: string }[] = []
  const walk = (list: CSSRuleList, media: string) => {
    for (const rule of Array.from(list)) {
      if (rule instanceof CSSMediaRule) walk(rule.cssRules, rule.media.mediaText)
      else if (rule instanceof CSSStyleRule) rules.push({ selector: rule.selectorText, content: rule.style.content, media })
    }
  }
  walk(style.sheet!.cssRules, '')
  style.remove()
  const opens = (state: string) => rules.filter((r) => r.selector.includes(`[data-tip]${state}::after`) && r.content.startsWith('attr('))
  expect(opens(':hover').map((r) => r.media)).toEqual(['(hover: hover)'])
  expect(opens(':focus-visible').map((r) => r.media)).toEqual([''])
})
