// @vitest-environment node
import { expect, it, vi } from 'vitest'
import type { Model } from '../../src/shared/lib/body3d/types'
import { readModel } from '../../src/shared/ui/body3d/download'
import { shouldPreload } from '../../src/shared/ui/body3d/preload'
import { modelSource } from '../../src/shared/ui/body3d/source'
import { packModel, type Geometry } from '../../tools/body3d/pack'
import { tiny as built } from './body3dFakes'

const model = built()
const index = { file: '/img/body3d/corpo-abc.bin', hash: 'abc' }
const setup = (kept?: unknown) => {
  const store = { get: vi.fn(async (_key: string) => kept as Model | undefined), put: vi.fn(async (_key: string, _model: Model) => {}) }
  const build = vi.fn(async (_url: string) => model)
  return { store, build, source: modelSource({ store, build, index }) }
}

const tiny: Geometry = {
  positions: new Float32Array([0, 0, 0, 10, 0, 0, 0, 20, 0]),
  attributes: new Uint8Array([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]),
  ao: new Uint8Array([255, 255, 255, 255, 255, 255]),
  indices: new Uint32Array([0, 1, 2]),
  ranges: { both: [0, 3], sup: [3, 0], deep: [3, 0] },
  pieces: [0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0],
  boxes: {},
}

it('guardado no aparelho: não usa a rede', async () => {
  const { source, build, store } = setup(model)
  expect(source.peek()).toBeNull()
  expect(await source.load()).toBe(model)
  // a chave leva a versão do formato montado: mudar o decodificador invalida o que foi guardado
  expect(store.get).toHaveBeenCalledWith('abc-1')
  expect(build).not.toHaveBeenCalled()
  expect(source.peek()).toBe(model)
})

it('sem nada guardado: baixa uma vez só, mesmo com dois pedidos, e guarda pelo hash', async () => {
  const { source, build, store } = setup()
  await Promise.all([source.load(), source.load()])
  expect(build).toHaveBeenCalledTimes(1)
  expect(build).toHaveBeenCalledWith(index.file)
  expect(store.put).toHaveBeenCalledWith('abc-1', model)
})

it('falha no download não fica guardada', async () => {
  const { source, build, store } = setup()
  build.mockRejectedValueOnce(new Error('sem rede'))
  await expect(source.load()).rejects.toThrow('sem rede')
  expect(store.put).not.toHaveBeenCalled()
  expect(await source.load()).toBe(model)
})

it('armazenamento com defeito não impede o 3D', async () => {
  const { source, store } = setup()
  store.get.mockRejectedValue(new Error('cheio'))
  store.put.mockRejectedValue(new Error('cheio'))
  expect(await source.load()).toBe(model)
})

it('guardado estragado é baixado de novo', async () => {
  const { source, build } = setup({ positions: null })
  await source.load()
  expect(build).toHaveBeenCalledTimes(1)
})

it('guardado incompleto, de uma versão antiga, é baixado de novo', async () => {
  for (const broken of [{ normals: undefined }, { min: undefined }, { ranges: undefined }, { ao: new Uint8Array(1) }]) {
    const { source, build } = setup({ ...built(), ...broken })
    await source.load()
    expect(build, Object.keys(broken)[0]).toHaveBeenCalledTimes(1)
  }
})

it('lê o arquivo compactado e recusa o que veio cortado ou não veio', async () => {
  const gz = new Uint8Array(packModel(tiny))
  const reply = (body: Uint8Array<ArrayBuffer>, status = 200) => (async () => new Response(body, { status })) as typeof fetch
  expect((await readModel('/m.bin', reply(gz))).indices).toHaveLength(3)
  await expect(readModel('/m.bin', reply(gz.slice(0, gz.length - 12)))).rejects.toThrow()
  await expect(readModel('/m.bin', reply(gz, 404))).rejects.toThrow('404')
})

it('só baixa de antemão com WebGL2, rede e sem economia de dados', () => {
  expect(shouldPreload(undefined, true, true)).toBe(true)
  expect(shouldPreload({ saveData: true }, true, true)).toBe(false)
  expect(shouldPreload(undefined, false, true)).toBe(false)
  expect(shouldPreload(undefined, true, false)).toBe(false)
})
