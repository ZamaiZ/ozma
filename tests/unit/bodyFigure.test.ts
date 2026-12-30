// @vitest-environment jsdom
import { act, createElement as h, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeAll, expect, it, vi } from 'vitest'
import type { BodyImage } from '../../src/shared/lib/body/types'
import { BodyFigure } from '../../src/shared/ui/body/BodyFigure'
import { BodyThumb } from '../../src/shared/ui/body/BodyThumb'
import { loadBody } from '../../src/shared/ui/body/images'
import { click, setupDom, text, wait } from './screen'

beforeAll(() => {
  setupDom()
  // o jsdom não desenha: sem contexto 2D o componente só não pinta
  HTMLCanvasElement.prototype.getContext = (() => null) as never
})

let root: ReturnType<typeof createRoot>
const mount = async (node: ReactNode) => {
  root = createRoot(document.body.appendChild(document.createElement('div')))
  await act(async () => root.render(node))
  await wait()
}
afterEach(() => {
  act(() => root.unmount())
  document.body.innerHTML = ''
})

/** 4×4, toda do músculo 1 (latíssimo). */
const image: BodyImage = {
  width: 4,
  height: 4,
  look: new Uint8ClampedArray(64).fill(255),
  map: new Uint8ClampedArray(Array.from({ length: 16 }, () => [1, 0, 0, 255]).flat()),
}

it('o toque diz o músculo', async () => {
  const onPick = vi.fn()
  await mount(h(BodyFigure, { view: 'back-sup', label: 'Costas', onPick, load: async () => image }))
  const canvas = document.querySelector('canvas')!
  expect(canvas.getAttribute('aria-label')).toBe('Costas')
  canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 100, height: 100 }) as DOMRect
  await act(async () => void canvas.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 50, clientY: 50 })))
  expect(onPick).toHaveBeenCalledWith('latissimo')
})

it('falha ao carregar pede nova tentativa', async () => {
  const load = vi.fn().mockRejectedValueOnce(new Error('sem rede')).mockResolvedValue(image)
  await mount(h(BodyFigure, { view: 'back-sup', label: 'Costas', load }))
  expect(text()).toContain('Não foi possível carregar a figura.')
  await click('Tentar de novo')
  expect(load).toHaveBeenCalledTimes(2)
  expect(text()).not.toContain('Não foi possível carregar a figura.')
})

it('miniatura usa o tamanho pequeno', async () => {
  const load = vi.fn().mockResolvedValue(image)
  await mount(h(BodyThumb, { links: [{ muscle: 'latissimo', role: 'principal' }, { muscle: 'biceps_longa', role: 'auxiliar' }], label: 'Puxada', load }))
  expect(load).toHaveBeenCalledWith('back-sup', 'thumb')
})

it('o carregamento reaproveita a vista e não guarda a falha', async () => {
  const fetch = vi.fn().mockRejectedValueOnce(new Error('sem rede')).mockResolvedValue({ ok: true, blob: async () => new Blob() })
  const decode = vi.fn(async () => ({ width: 2, height: 1, close() {} }))
  vi.stubGlobal('fetch', fetch)
  vi.stubGlobal('createImageBitmap', decode)
  HTMLCanvasElement.prototype.getContext = (() => ({ drawImage() {}, getImageData: () => ({ width: 2, height: 1, data: new Uint8ClampedArray(8) }) })) as never
  await mount(null)

  await expect(loadBody('front-sup', 'full')).rejects.toThrow('sem rede')
  const loaded = await loadBody('front-sup', 'full')
  expect(loaded.width).toBe(2)
  expect(await loadBody('front-sup', 'full')).toBe(loaded)
  expect(fetch.mock.calls.map(([url]) => url)).toContain('/img/body/front-sup-map.png')
  expect(fetch).toHaveBeenCalledTimes(4)
  // o mapa é dado: o navegador não pode mexer nos valores
  expect(decode).toHaveBeenCalledWith(expect.anything(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })
  vi.unstubAllGlobals()
})

it('enquanto a figura não chega, diz que está carregando', async () => {
  await mount(h(BodyFigure, { view: 'front-deep', label: 'Frente', load: () => new Promise<BodyImage>(() => {}) }))
  expect(text()).toContain('Carregando…')
})
