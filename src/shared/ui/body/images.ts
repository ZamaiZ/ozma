/** Carrega as imagens da figura e pinta o canvas. */
import { useEffect, useRef, useState, type RefObject } from 'react'
import type { MuscleId } from '../../lib/muscles'
import { paint } from '../../lib/body/pixels'
import type { BodyImage, Finish, Level, Theme, View } from '../../lib/body/types'

export type BodyLoader = (view: View, size: 'full' | 'thumb') => Promise<BodyImage>

async function read(url: string): Promise<ImageData> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`${response.status} em ${url}`)
  // o mapa é dado: sem pré-multiplicar o alfa nem converter cor, os valores chegam iguais
  const bitmap = await createImageBitmap(await response.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })
  const canvas = document.createElement('canvas')
  canvas.width = bitmap.width
  canvas.height = bitmap.height
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('sem contexto 2D')
  context.drawImage(bitmap, 0, 0)
  bitmap.close()
  return context.getImageData(0, 0, canvas.width, canvas.height)
}

const cache = new Map<string, Promise<BodyImage>>()

export const loadBody: BodyLoader = (view, size) => {
  const name = `/img/body/${view}-${size === 'thumb' ? 'thumb-' : ''}`
  let found = cache.get(name)
  if (!found) {
    found = Promise.all([read(`${name}look.webp`), read(`${name}map.png`)]).then(([look, map]) => ({ width: look.width, height: look.height, look: look.data, map: map.data }))
    cache.set(name, found)
    // a falha não fica guardada: a nova tentativa busca de novo
    found.catch(() => cache.delete(name))
  }
  return found
}

export function useBodyImage(view: View, size: 'full' | 'thumb', load: BodyLoader) {
  const [loaded, setLoaded] = useState<{ view: View; image: BodyImage } | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const loader = useRef(load)
  loader.current = load

  useEffect(() => {
    let live = true
    setFailed(false)
    loader.current(view, size).then(
      (image) => live && setLoaded({ view, image }),
      () => live && setFailed(true),
    )
    return () => void (live = false)
  }, [view, size, attempt])

  return { loaded, failed, retry: () => setAttempt((n) => n + 1) }
}

type Looks = { theme: Theme; finish?: Finish; levels?: Partial<Record<MuscleId, Level>>; highlight?: readonly MuscleId[] }

export function usePaint(canvas: RefObject<HTMLCanvasElement | null>, image: BodyImage | undefined, looks: Looks) {
  // quem chama costuma montar os objetos na hora: repinta só quando o conteúdo muda
  const key = JSON.stringify([looks.theme, looks.finish, looks.levels ?? {}, looks.highlight ?? []])
  useEffect(() => {
    const context = image && canvas.current?.getContext('2d')
    if (!context) return
    const data = context.createImageData(image.width, image.height)
    data.data.set(paint(image, looks))
    context.putImageData(data, 0, 0)
  }, [image, key])
}
