// @vitest-environment jsdom
import { act, createElement as h, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import CatalogRoute from '../../src/app/pages/CatalogRoute'
import { readyRoutes } from '../../src/app/shell/nav'
import { Sidebar } from '../../src/app/shell/Sidebar'
import type { AuthGateway, ProfileRepository } from '../../src/features/auth/application/ports'
import { AuthProvider } from '../../src/features/auth/presentation/context'
import { createCatalogService } from '../../src/features/catalog/application/catalogService'
import { CatalogPage } from '../../src/features/catalog/presentation/CatalogPage'
import { Motion } from '../../src/shared/motion/Motion'
import { ToastProvider } from '../../src/shared/overlay/Toast'
import type { BodyImage } from '../../src/shared/lib/body/types'
import { exercise, memoryCatalog } from './catalogFakes'
import { button, buttons, click, setupDom, text, type, wait } from './screen'

/** Sem telas estreitas quando `wide`: é o computador. */
let wide = false
beforeAll(() => {
  setupDom()
  window.matchMedia = ((q: string) => ({ matches: !q.includes('reduced-motion') && !(wide && q.includes('max-width')), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as never
  HTMLCanvasElement.prototype.getContext = (() => null) as never
})
beforeEach(() => {
  wide = false
  // a limpeza diária já rodou: estes testes não são sobre ela
  localStorage.clear()
})

let root: ReturnType<typeof createRoot>
afterEach(() => {
  act(() => root.unmount())
  document.body.innerHTML = ''
})

const image: BodyImage = { width: 2, height: 2, look: new Uint8ClampedArray(16), map: new Uint8ClampedArray(16) }
const load = async () => image

const render = async (node: ReactNode, path = '/') => {
  root = createRoot(document.body.appendChild(document.createElement('div')))
  await act(async () => root.render(h(MemoryRouter, { initialEntries: [path] }, h(Motion, { load: () => Promise.reject(new Error('sem animação')), children: h(ToastProvider, null, node) }))))
  await wait()
}
async function page(fake = memoryCatalog({ exercises: many(30) })) {
  await render(h(CatalogPage, { service: createCatalogService(fake.repo, () => 'f'), load }))
  return fake
}

const many = (n: number) => Array.from({ length: n }, (_, i) => exercise({ id: `s${i}`, name: `Supino ${String(i).padStart(2, '0')}` }))
const REMADA = exercise({ id: 'r', name: 'Remada curvada', muscles: [{ muscle: 'latissimo', role: 'principal' }, { muscle: 'biceps_longa', role: 'auxiliar' }] })
const PARADA = exercise({ id: 'p', name: 'Remada antiga', active: false, muscles: [{ muscle: 'latissimo', role: 'principal' }] })

const cards = () => [...document.querySelectorAll('.exercise-card')]
const names = () => cards().map((c) => c.querySelector('b')!.textContent)
const select = async (label: string, value: string) => {
  const found = [...document.querySelectorAll('label')].find((l) => l.querySelector('span')?.textContent === label)!.querySelector('select')!
  await act(async () => {
    found.value = value
    found.dispatchEvent(new Event('change', { bubbles: true }))
  })
  await wait()
}

it('pagina de 24 em 24', async () => {
  await page()
  expect(cards()).toHaveLength(24)
  expect(text()).toContain('Página 1 de 2')
  expect(button('Anterior').disabled).toBe(true)
  await click('Próxima')
  expect(cards()).toHaveLength(6)
  expect(text()).toContain('Página 2 de 2')
  expect(button('Próxima').disabled).toBe(true)
})

it('busca e filtros', async () => {
  await page(memoryCatalog({ exercises: [...many(30), REMADA, PARADA] }))
  await click('Próxima')
  await type('Buscar exercício', 'remada')
  expect(names()).toEqual(['Remada curvada'])
  await click('Inativos')
  expect(names()).toEqual(['Remada antiga'])
  expect(cards()[0].textContent).toContain('Inativo')
  await click('Todos')
  expect(names()).toEqual(['Remada antiga', 'Remada curvada'])
  await type('Buscar exercício', '')
  await click('Costas')
  expect(names()).toEqual(['Remada antiga', 'Remada curvada'])
  await select('Músculo', 'trapezio_sup')
  expect(text()).toContain('Nenhum exercício com esse filtro.')
  await click('Costas')
  await select('Músculo', 'peito_esternal')
  expect(cards()).toHaveLength(24)
  expect(text()).toContain('Página 1 de 2')
})

it('mudar o filtro volta à primeira página', async () => {
  await page()
  await click('Próxima')
  await type('Buscar exercício', 'supino')
  expect(text()).toContain('Página 1 de 2')
})

it('ordena pelos mais recentes', async () => {
  await page(memoryCatalog({ exercises: [REMADA, exercise({ id: 'n', name: 'Zercher', createdAt: '2026-12-30T12:00:00Z' })] }))
  expect(names()).toEqual(['Remada curvada', 'Zercher'])
  await click('Recentes')
  expect(names()).toEqual(['Zercher', 'Remada curvada'])
})

it('cada exercício mostra os seus músculos', async () => {
  await page(memoryCatalog({ exercises: [REMADA] }))
  expect(cards()[0].textContent).toContain('Latíssimo do dorso')
  expect(cards()[0].querySelector('canvas')!.getAttribute('aria-label')).toBe('Trabalha Latíssimo do dorso')
})

it('com mídia, a miniatura é o arquivo', async () => {
  const media = { kind: 'image' as const, path: 'exercises/r/a.jpg', thumbPath: 'exercises/r/a-thumb.webp', mime: 'image/jpeg', bytes: 1 }
  await page(memoryCatalog({ exercises: [{ ...REMADA, media }] }))
  expect(cards()[0].querySelector('img')!.getAttribute('src')).toBe('https://arquivos.test/exercises/r/a-thumb.webp')
  expect(cards()[0].querySelector('canvas')).toBeNull()
})

it('erro e nova tentativa', async () => {
  const fake = memoryCatalog({ exercises: [REMADA] })
  fake.failList = true
  await page(fake)
  expect(text()).toContain('Não foi possível carregar o catálogo.')
  fake.failList = false
  await click('Tentar de novo')
  expect(names()).toEqual(['Remada curvada'])
})

it('recarrega quando o catálogo muda em outro aparelho', async () => {
  const fake = await page(memoryCatalog({ exercises: [REMADA] }))
  fake.exercises.push(PARADA)
  fake.exercises[1].active = true
  await act(async () => fake.changed())
  await wait()
  expect(names()).toEqual(['Remada antiga', 'Remada curvada'])
})

it('tabela fora do celular', async () => {
  await page(memoryCatalog({ exercises: [REMADA, PARADA] }))
  expect(buttons().some((b) => b.textContent === 'Tabela')).toBe(false)
  act(() => root.unmount())
  document.body.innerHTML = ''
  wide = true
  await page(memoryCatalog({ exercises: [REMADA, exercise({ id: 't', name: 'Esteira', measure: 'time', muscles: [] })] }))
  await click('Tabela')
  expect([...document.querySelectorAll('th')].map((e) => e.textContent)).toEqual(['Nome', 'Medida', 'Principais', 'Situação'])
  expect([...document.querySelectorAll('tbody tr')].map((tr) => [...tr.querySelectorAll('td')].map((td) => td.textContent))).toEqual([
    ['Esteira', 'Tempo', '—', 'Ativo'],
    ['Remada curvada', 'Carga e repetições', 'Latíssimo do dorso', 'Ativo'],
  ])
})

const gateway = (admin: () => Promise<boolean>) =>
  ({ isAdmin: admin, session: async () => ({ userId: 'u1', email: 'ana@example.test' }), onSessionChange: () => () => {} }) as unknown as AuthGateway
const profiles = { load: async () => ({ name: '', birthDate: null, heightCm: null }), watch: () => () => {} } as unknown as ProfileRepository
const auth = (g: AuthGateway, children: ReactNode) => h(AuthProvider, { gateway: g, profiles, exportParts: async () => ({}), children })
const routes = (g: AuthGateway) =>
  auth(g, h(Routes, null, h(Route, { path: '/', element: h('p', null, 'tela de hoje') }), h(Route, { path: '/admin/catalogo', element: h(CatalogRoute) })))

it('quem não é admin volta ao Hoje', async () => {
  await render(routes(gateway(async () => false)), '/admin/catalogo')
  expect(text()).toContain('tela de hoje')
})

it('sem conseguir confirmar o acesso, pede nova tentativa', async () => {
  const ask = vi.fn().mockRejectedValueOnce(new Error('sem rede')).mockResolvedValue(false)
  await render(routes(gateway(ask)), '/admin/catalogo')
  expect(text()).toContain('Não foi possível confirmar o seu acesso.')
  await click('Tentar de novo')
  expect(text()).toContain('tela de hoje')
  expect(ask).toHaveBeenCalledTimes(2)
})

it('o menu só mostra Catálogo ao admin', async () => {
  expect(readyRoutes(false)).not.toContain('/admin/catalogo')
  expect(readyRoutes(true)).toContain('/admin/catalogo')
  const links = () => [...document.querySelectorAll('nav[aria-label="Navegação"] a')].map((a) => a.textContent)
  const bar = (admin: boolean) => auth(gateway(async () => admin), h(Sidebar, { collapsed: false, onToggle() {}, email: 'ana@example.test', onSignOut() {} }))
  await render(bar(true))
  expect(links()).toContain('Catálogo')
  act(() => root.unmount())
  document.body.innerHTML = ''
  await render(bar(false))
  expect(links()).not.toContain('Catálogo')
})
