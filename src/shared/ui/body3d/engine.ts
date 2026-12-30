/** O 3D de verdade, num pacote só: se o navegador dá conta, de onde vem o modelo e quem desenha. */
import type { Model } from '../../lib/body3d/types'
import { createRenderer, type CreateRenderer } from './renderer'
import { source } from './source'

export type Engine = {
  supported(): boolean
  /** O modelo, se já está na memória. */
  peek(): Model | null
  load(): Promise<Model>
  create: CreateRenderer
}

let webgl2: boolean | undefined

/** Pergunta uma vez só: cada pergunta abre um contexto na placa gráfica. */
function supported(): boolean {
  if (webgl2 === undefined) {
    try {
      webgl2 = typeof WebGL2RenderingContext !== 'undefined' && !!document.createElement('canvas').getContext('webgl2')
    } catch {
      webgl2 = false
    }
  }
  return webgl2
}

export const engine: Engine = { supported, peek: source.peek, load: source.load, create: createRenderer }
