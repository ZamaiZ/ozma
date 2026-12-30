// @vitest-environment jsdom
import { act, createElement as h, type ComponentProps } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeAll, expect, it, vi } from 'vitest'
import type { BodyImage } from '../../src/shared/lib/body/types'
import type { Model } from '../../src/shared/lib/body3d/types'
import { BodyStage } from '../../src/shared/ui/body3d/BodyStage'
import { fake, tiny } from './body3dFakes'
import { click, setupDom, text, wait } from './screen'

beforeAll(() => {
  setupDom()
  HTMLCanvasElement.prototype.getContext = (() => null) as never
})

let root: ReturnType<typeof createRoot> | null = null
const unmount = () => {
  act(() => root?.unmount())
  root = null
}
afterEach(() => {
  unmount()
  document.body.innerHTML = ''
})

const image: BodyImage = { width: 1, height: 1, look: new Uint8ClampedArray(4), map: new Uint8ClampedArray(4) }

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((done) => (resolve = done))
  return { promise, resolve }
}

async function mount(over: Partial<ComponentProps<typeof BodyStage>>) {
  const onFacing = vi.fn()
  const props: ComponentProps<typeof BodyStage> = {
    view: 'front-sup',
    frame: [],
    visibleRatio: 1,
    move: { n: 0, kind: 'frame' },
    finish: 'natural',
    highlight: [],
    label: 'Corpo',
    onPick: vi.fn(),
    onFacing,
    load: async () => image,
    ...over,
  }
  root = createRoot(document.body.appendChild(document.createElement('div')))
  await act(async () => root!.render(h(BodyStage, props)))
  await wait()
  return { onFacing }
}

const figure = () => document.querySelector('[data-figure]')!.getAttribute('data-figure')
const lose = () => act(async () => void document.querySelector('canvas')!.dispatchEvent(new Event('webglcontextlost', { cancelable: true })))

it('sem WebGL2 fica a imagem, sem aviso', async () => {
  const engine = { ...fake(), supported: () => false }
  await mount({ engine })
  await wait(450)
  expect(figure()).toBe('2d')
  expect(text()).not.toContain('3D')
  expect(engine.load).not.toHaveBeenCalled()
})

it('enquanto baixa mostra a imagem e o aviso; quando chega, troca sozinha', async () => {
  const pending = deferred<Model>()
  await mount({ engine: fake(() => pending.promise) })
  expect(text()).not.toContain('Preparando o 3D…')
  await wait(450)
  expect([figure(), text()]).toEqual(['2d', expect.stringContaining('Preparando o 3D…')])
  await act(async () => pending.resolve(tiny()))
  expect(figure()).toBe('3d')
  expect(text()).not.toContain('Preparando o 3D…')
})

it('download que falha oferece tentar de novo', async () => {
  const load = vi.fn<() => Promise<Model>>().mockRejectedValueOnce(new Error('sem rede')).mockResolvedValue(tiny())
  await mount({ engine: fake(load) })
  expect(figure()).toBe('2d')
  expect(text()).toContain('Não foi possível abrir o 3D.')
  await click('Tentar de novo')
  expect(figure()).toBe('3d')
})

it('contexto perdido volta à imagem, e a nova tentativa funciona', async () => {
  const s = await mount({ engine: fake() })
  await lose()
  expect(figure()).toBe('2d')
  // a imagem só tem frente e costas: o selo sai de Lado
  expect(s.onFacing).toHaveBeenLastCalledWith('front')
  await click('Tentar de novo')
  expect(figure()).toBe('3d')
})

it('saiu antes de chegar: nenhum visor é criado', async () => {
  const pending = deferred<Model>()
  const engine = fake(() => pending.promise)
  await mount({ engine })
  unmount()
  await act(async () => pending.resolve(tiny()))
  expect(engine.create).not.toHaveBeenCalled()
})
