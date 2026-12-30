/** Monta o modelo fora da linha principal: o app continua livre enquanto baixa. */
import { readModel } from './download'

self.onmessage = async ({ data: url }: MessageEvent<string>) => {
  try {
    const model = await readModel(url)
    const buffers = [model.positions, model.normals, model.attributes, model.ao, model.indices, model.pieces].map((a) => a.buffer as ArrayBuffer)
    self.postMessage({ model }, { transfer: buffers })
  } catch (error) {
    self.postMessage({ error: String(error) })
  }
}
