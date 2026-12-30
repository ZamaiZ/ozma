// @vitest-environment jsdom
import { act, createElement as h, type ComponentProps } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeAll, expect, it, vi } from 'vitest'
import { Body3D } from '../../src/shared/ui/body3d/Body3D'
import { fakeRenderer, tiny } from './body3dFakes'
import { wait } from './screen'

/** Movimento reduzido ligado por padrão: a câmera chega na hora. */
let still = true

beforeAll(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  window.matchMedia = ((q: string) => ({ matches: still && q.includes('reduced-motion'), media: q, addEventListener() {}, removeEventListener() {} })) as never
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, value: 360 })
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, value: 500 })
})

let root: ReturnType<typeof createRoot> | null = null
const unmount = () => {
  act(() => root?.unmount())
  root = null
}
afterEach(() => {
  unmount()
  document.body.innerHTML = ''
  still = true
  vi.unstubAllGlobals()
})

type Props = ComponentProps<typeof Body3D>

async function mount(over: Partial<Props>) {
  const { renderer, last } = fakeRenderer()
  const onPick = vi.fn()
  const onFacing = vi.fn()
  let props: Props = {
    model: tiny(),
    view: 'front-sup',
    frame: [],
    visibleRatio: 1,
    move: { n: 0, kind: 'frame' },
    finish: 'natural',
    highlight: [],
    label: 'Corpo',
    onPick,
    onFacing,
    onLost: vi.fn(),
    create: () => renderer,
    ...over,
  }
  root = createRoot(document.body.appendChild(document.createElement('div')))
  const render = async () => {
    await act(async () => root!.render(h(Body3D, props)))
    await wait(50)
  }
  await render()
  return {
    renderer,
    last,
    onPick,
    onFacing,
    unmount,
    update: async (next: Partial<Props>) => {
      props = { ...props, ...next }
      await render()
    },
    pointer: async (type: string, x: number, y: number) => {
      const event = new MouseEvent(type, { bubbles: true, clientX: x, clientY: y })
      Object.defineProperty(event, 'pointerId', { value: 1 })
      await act(async () => void document.querySelector('canvas')!.dispatchEvent(event))
      await wait(50)
    },
  }
}

it('vira mantendo a aproximação e enquadra quando pedem', async () => {
  const s = await mount({ view: 'front-sup', frame: ['latissimo'], move: { n: 0, kind: 'frame' } })
  const zoom = s.last().camera.zoom
  expect(zoom).toBeGreaterThan(1)
  await s.update({ view: 'back-sup', move: { n: 1, kind: 'turn' } })
  expect(s.last().camera.yaw).toBeCloseTo(Math.PI)
  expect(s.last().camera.zoom).toBe(zoom)
  await s.update({ frame: [], view: 'front-sup', move: { n: 2, kind: 'frame' } })
  expect(s.last().camera.zoom).toBe(1)
  expect(Math.cos(s.last().camera.yaw)).toBeCloseTo(1)
})

it('a camada profunda chega ao desenho', async () => {
  const s = await mount({ view: 'front-deep' })
  expect(s.last().deep).toBe(true)
})

it('toque diz o músculo, e arrastar avisa que está de lado', async () => {
  const s = await mount({})
  s.renderer.pick.mockReturnValue(1)
  await s.pointer('pointerdown', 100, 100)
  await s.pointer('pointerup', 100, 100)
  expect(s.onPick).toHaveBeenCalledWith('latissimo')
  await s.pointer('pointerdown', 0, 100)
  await s.pointer('pointermove', 143, 100)
  expect(s.onFacing).toHaveBeenLastCalledWith('side')
})

/** Com movimento ligado, a volta leva 650 ms: dá tempo de um dedo interromper. */
async function turning() {
  still = false
  // no jsdom o relógio dos quadros não é o de performance.now(), como no navegador
  vi.stubGlobal('requestAnimationFrame', (frame: FrameRequestCallback) => window.setTimeout(() => frame(performance.now()), 16))
  vi.stubGlobal('cancelAnimationFrame', (id: number) => window.clearTimeout(id))
  const s = await mount({})
  await s.update({ view: 'back-sup', move: { n: 1, kind: 'turn' } })
  return s
}

it('arrasto vertical durante a volta não gira nem a interrompe', async () => {
  const s = await turning()
  await s.pointer('pointerdown', 100, 100)
  await s.pointer('pointermove', 103, 130)
  await s.pointer('pointercancel', 103, 130)
  await act(async () => wait(800))
  expect(Math.cos(s.last().camera.yaw)).toBeCloseTo(-1)
  expect(s.onFacing).toHaveBeenLastCalledWith('back')
})

it('volta interrompida por um arrasto avisa o lado que ficou de frente', async () => {
  const s = await turning()
  await s.pointer('pointerdown', 100, 100)
  await s.pointer('pointermove', 112, 100)
  expect(s.onFacing).toHaveBeenLastCalledWith('front')
})

it('libera o visor ao sair', async () => {
  const s = await mount({})
  s.unmount()
  expect(s.renderer.dispose).toHaveBeenCalled()
})

it('erro ao criar o visor avisa quem chamou', async () => {
  const onLost = vi.fn()
  await mount({
    onLost,
    create: () => {
      throw new Error('sem GPU')
    },
  })
  expect(onLost).toHaveBeenCalled()
})
