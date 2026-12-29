import { useEffect, useId, type RefObject } from 'react'

/** Cor do mapa de deslocamento no ponto (x, y) de uma pílula: a lente só entorta perto da borda. */
export function displacementAt(x: number, y: number, w: number, h: number, radius: number, bezel = 20): [number, number] {
  const rad = Math.min(h / 2, radius)
  const px = x + 0.5 - w / 2
  const py = y + 0.5 - h / 2
  const qx = Math.abs(px) - (w / 2 - rad)
  const qy = Math.abs(py) - (h / 2 - rad)
  const inside = rad - Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - Math.min(Math.max(qx, qy), 0)
  let nx = 0
  let ny = 0
  if (qx > 0 && qy > 0) {
    const l = Math.hypot(qx, qy)
    nx = (Math.sign(px) * qx) / l
    ny = (Math.sign(py) * qy) / l
  } else if (qx > qy) nx = Math.sign(px)
  else ny = Math.sign(py)
  const m = inside >= 0 && inside < bezel ? (1 - inside / bezel) ** 2 : 0
  return [128 - nx * m * 127, 128 - ny * m * 127]
}

const SVG = 'http://www.w3.org/2000/svg'

const node = (name: string, attributes: Record<string, string>) => {
  const el = document.createElementNS(SVG, name)
  for (const [key, value] of Object.entries(attributes)) el.setAttribute(key, value)
  return el
}

function paintMap(canvas: HTMLCanvasElement, w: number, h: number, radius: number): string | null {
  canvas.width = w
  canvas.height = h
  const context = canvas.getContext('2d')
  if (!context) return null
  const map = context.createImageData(w, h)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const [r, g] = displacementAt(x, y, w, h, radius)
      map.data.set([r, g, 128, 255], (y * w + x) * 4)
    }
  context.putImageData(map, 0, 0)
  return canvas.toDataURL()
}

/** Refração nas bordas do vidro flutuante. Só o Chromium aceita filtro SVG no fundo; fora dele fica o desfoque do CSS. */
export function useRefraction(ref: RefObject<HTMLElement | null>, radius = 32): void {
  const id = `lens-${useId().replace(/[^\w-]/g, '')}`

  useEffect(() => {
    const el = ref.current
    if (!el || !('userAgentData' in navigator) || typeof ResizeObserver === 'undefined') return

    const svg = node('svg', { width: '0', height: '0', 'aria-hidden': 'true', style: 'position:absolute' })
    const filter = node('filter', { id, 'color-interpolation-filters': 'sRGB' })
    const image = node('feImage', { x: '0', y: '0', result: 'map', preserveAspectRatio: 'none' })
    const lens = node('feDisplacementMap', { in: 'SourceGraphic', in2: 'map', scale: '38', xChannelSelector: 'R', yChannelSelector: 'G' })
    filter.append(image, lens)
    svg.append(filter)
    document.body.append(svg)

    const canvas = document.createElement('canvas')
    const observer = new ResizeObserver(() => {
      const w = el.offsetWidth
      const h = el.offsetHeight
      const map = w && h ? paintMap(canvas, w, h, radius) : null
      if (!map) return
      image.setAttribute('href', map)
      image.setAttribute('width', String(w))
      image.setAttribute('height', String(h))
      el.style.backdropFilter = `url(#${id}) blur(7px) saturate(180%)`
    })
    observer.observe(el)

    return () => {
      observer.disconnect()
      svg.remove()
      el.style.backdropFilter = ''
    }
  }, [ref, id, radius])
}
