/** Busca o arquivo do modelo e o monta. No app roda dentro do worker. */
import { decodeModel } from '../../lib/body3d/format'
import type { Model } from '../../lib/body3d/types'

export async function readModel(url: string, fetcher: typeof fetch = fetch): Promise<Model> {
  const response = await fetcher(url)
  if (!response.ok) throw new Error(`${response.status} em ${url}`)
  let data = await response.arrayBuffer()
  // o servidor pode entregar o gzip como está ou já descompactado
  const start = new Uint8Array(data, 0, Math.min(2, data.byteLength))
  if (start[0] === 0x1f && start[1] === 0x8b)
    data = await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  return decodeModel(data)
}
