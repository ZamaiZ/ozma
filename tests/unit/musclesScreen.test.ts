// @vitest-environment jsdom
import { act, createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeAll, expect, it, vi } from 'vitest'
import { MusclesPage } from '../../src/features/body/presentation/MusclesPage'
import type { Exercise } from '../../src/features/catalog/domain/exercise'
import type { BodyImage } from '../../src/shared/lib/body/types'
import { GROUPS, MUSCLES } from '../../src/shared/lib/muscles'
import { Motion } from '../../src/shared/motion/Motion'
import { ToastProvider } from '../../src/shared/overlay/Toast'
import type { BodyLoader } from '../../src/shared/ui/body/images'
import type { Engine } from '../../src/shared/ui/body3d/engine'
import { fake } from './body3dFakes'
import { exercise } from './catalogFakes'
import { click, setupDom, text, wait } from './screen'

beforeAll(() => {
  setupDom()
  HTMLCanvasElement.prototype.getContext = (() => null) as never
})

let root: ReturnType<typeof createRoot>
afterEach(() => {
  act(() => root.unmount())
  document.body.innerHTML = ''
  localStorage.clear()
})

/** 4×4, toda do músculo 1 (latíssimo). */
const image: BodyImage = {
  width: 4,
  height: 4,
  look: new Uint8ClampedArray(64).fill(255),
  map: new Uint8ClampedArray(Array.from({ length: 16 }, () => [1, 0, 0, 255]).flat()),
}

const SUPINO = exercise({ id: 's', name: 'Supino reto', muscles: [{ muscle: 'peito_esternal', role: 'principal' }] })
const PUXADA = exercise({ id: 'p', name: 'Puxada alta', muscles: [{ muscle: 'latissimo', role: 'principal' }] })

async function mount(loadExercises: () => Promise<Exercise[]> = async () => [SUPINO, PUXADA], load: BodyLoader = async () => image, engine?: Engine) {
  root = createRoot(document.body.appendChild(document.createElement('div')))
  const page = h(MusclesPage, { loadExercises, load, engine })
  await act(async () => root.render(h(MemoryRouter, null, h(Motion, { load: () => Promise.reject(new Error('sem animação')), children: h(ToastProvider, null, page) }))))
  await wait()
}

const view = () => document.querySelector('.muscle-view')!.textContent
const listed = () => [...document.querySelectorAll('.muscle-list .muscle-name')].map((e) => e.textContent)
const dialog = () => document.querySelector('[role="dialog"]')?.textContent ?? ''

/** Baixa o dedo e arrasta sobre a figura, sem soltar (assim não há embalo). */
async function drag(dx: number) {
  const canvas = document.querySelector('canvas')!
  for (const [type, x] of [
    ['pointerdown', 0],
    ['pointermove', dx],
  ] as const) {
    const event = new MouseEvent(type, { bubbles: true, clientX: x, clientY: 100 })
    Object.defineProperty(event, 'pointerId', { value: 1 })
    await act(async () => void canvas.dispatchEvent(event))
  }
}

it('começa no corpo todo, com a explicação', async () => {
  await mount()
  expect(view()).toBe('Frente')
  expect(text()).toContain('A figura se acende quando você concluir séries. Toque num grupo ou num músculo para conhecer.')
  expect(listed()).toEqual([])
})

it('os grupos levam aos 42 músculos', async () => {
  await mount()
  const names: (string | null)[] = []
  for (const group of GROUPS) {
    await click(group.name)
    names.push(...listed())
  }
  expect(names.sort()).toEqual(MUSCLES.map((m) => m.name).sort())
})

it('cada músculo diz em quantos exercícios é o principal', async () => {
  await mount()
  await click('Peito')
  const row = (name: string) => [...document.querySelectorAll('.muscle-list button')].find((b) => b.textContent?.startsWith(name))!.textContent
  expect(row('Peitoral esternal')).toContain('1 exercício')
  expect(row('Peitoral clavicular')).toContain('0 exercícios')
})

it('grupo vira a figura, e os botões giram, trocam de camada e voltam', async () => {
  await mount()
  await click('Costas')
  expect(view()).toBe('Costas')
  expect(document.querySelector('[aria-label="Grupos musculares"] [aria-pressed="true"]')!.textContent).toBe('Costas')
  await click('Virar')
  expect(view()).toBe('Frente')
  await click('Camada')
  expect(view()).toBe('Frente · profunda')
  await click('Corpo todo')
  expect(view()).toBe('Frente')
  expect(listed()).toEqual([])
})

it('folha do músculo com a meta e os exercícios para começar', async () => {
  await mount()
  await click('Peito')
  await click('Peitoral esternal')
  expect(dialog()).toContain('0 séries por semana · meta 10 a 20')
  expect(dialog()).toContain('Sem estímulo nesta semana.')
  expect(dialog()).toContain('Exercícios para começar')
  expect(dialog()).toContain('Supino reto')
  expect(dialog()).toContain('principal')
  expect(dialog()).not.toContain('Puxada alta')
  await click('Fechar')
  await click('Costas')
  await click('Romboide menor')
  expect(dialog()).toContain('0 séries por semana · sem meta')
  expect(dialog()).toContain('Nenhum exercício do catálogo trabalha este músculo ainda.')
})

it('tocar na figura abre a folha do músculo', async () => {
  await mount()
  const canvas = document.querySelector('canvas')!
  canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 100, height: 100 }) as DOMRect
  await act(async () => void canvas.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 50, clientY: 50 })))
  await wait()
  expect(dialog()).toContain('Latíssimo do dorso')
  expect(dialog()).toContain('Puxada alta')
})

it('sem exercícios, a figura e os grupos continuam', async () => {
  const load = vi.fn().mockRejectedValueOnce(new Error('sem rede')).mockResolvedValue([SUPINO])
  await mount(load)
  await click('Peito')
  expect(listed()).toHaveLength(5)
  await click('Peitoral esternal')
  expect(dialog()).toContain('Não foi possível carregar os exercícios.')
  await click('Tentar de novo')
  expect(dialog()).toContain('Supino reto')
})

it('sem figura, a lista continua', async () => {
  await mount(undefined, () => Promise.reject(new Error('sem rede')))
  expect(text()).toContain('Não foi possível carregar a figura.')
  await click('Costas')
  expect(listed()).toHaveLength(8)
})

it('com movimento reduzido, rola até a figura sem animar', async () => {
  const before = window.matchMedia
  window.matchMedia = ((q: string) => ({ matches: true, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as never
  const scroll = vi.fn()
  Element.prototype.scrollIntoView = scroll
  await mount()
  await click('Costas')
  await click('Latíssimo do dorso')
  expect(scroll).toHaveBeenCalledWith({ block: 'start', behavior: 'auto' })
  window.matchMedia = before
  delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView
})

it('escolhe entre Natural e Neutra e lembra', async () => {
  await mount()
  const pressed = () => document.querySelector('[aria-label="Cores da figura"] [aria-pressed="true"]')!.textContent
  expect(pressed()).toBe('Natural')
  await click('Neutra')
  expect([pressed(), localStorage.getItem('ozma-figura')]).toEqual(['Neutra', 'neutra'])
})

it('arrastar a figura até o lado muda o selo, e Virar volta a um lado', async () => {
  await mount(undefined, undefined, fake())
  expect(document.querySelector('[data-figure]')!.getAttribute('data-figure')).toBe('3d')
  await drag(143)
  expect(view()).toBe('Lado')
  await click('Virar')
  expect(view()).toBe('Costas')
})
