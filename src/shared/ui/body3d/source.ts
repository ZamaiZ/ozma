/** De onde vem o modelo 3D: da memória, do aparelho ou, só na primeira vez, da rede. */
import index from '../../lib/body3d/index.json'
import type { Model } from '../../lib/body3d/types'
import { indexedStore, type ModelStore } from './store'

type Deps = { store: ModelStore; build(url: string): Promise<Model>; index: { file: string; hash: string } }

/** Aumentar quando o modelo montado (`Model`, ou o que `decodeModel` põe nele) mudar: o guardado antigo deixa de valer. */
const SHAPE = 1

/** O que veio do aparelho tem todos os campos, nos tamanhos que combinam entre si. */
function whole(kept: Model | undefined): kept is Model {
  if (!(kept?.positions instanceof Float32Array)) return false
  const vertices = kept.positions.length / 3
  return (
    kept.normals instanceof Int8Array &&
    kept.normals.length === vertices * 4 &&
    kept.attributes instanceof Uint8Array &&
    kept.attributes.length === vertices * 4 &&
    kept.ao instanceof Uint8Array &&
    kept.ao.length === vertices * 2 &&
    kept.indices instanceof Uint32Array &&
    kept.pieces instanceof Float32Array &&
    [kept.min, kept.max, kept.ranges?.both, kept.ranges?.sup, kept.ranges?.deep].every(Array.isArray) &&
    !!kept.boxes
  )
}

export function modelSource({ store, build, index }: Deps) {
  let loaded: Model | null = null
  let pending: Promise<Model> | null = null

  async function obtain(): Promise<Model> {
    const key = `${index.hash}-${SHAPE}`
    const kept = await store.get(key).catch(() => undefined)
    if (whole(kept)) return kept
    const model = await build(index.file)
    // sem armazenamento o modelo vale só nesta sessão
    store.put(key, model).catch(() => {})
    return model
  }

  return {
    /** O modelo, se já está na memória: a tela abre sem passar pela imagem. */
    peek: () => loaded,
    load(): Promise<Model> {
      pending ??= obtain().then(
        (model) => (loaded = model),
        (error) => {
          // a falha não fica guardada: a nova tentativa baixa de novo
          pending = null
          throw error
        },
      )
      return pending
    },
  }
}

function buildInWorker(url: string): Promise<Model> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./model.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }: MessageEvent<{ model?: Model; error?: string }>) => {
      worker.terminate()
      if (data.model) resolve(data.model)
      else reject(new Error(data.error))
    }
    worker.onerror = (event) => {
      worker.terminate()
      reject(new Error(event.message || 'falha ao montar o modelo'))
    }
    worker.postMessage(url)
  })
}

export const source = modelSource({ store: indexedStore, build: buildInWorker, index })
