import { readFileSync } from 'node:fs'
import sharp from 'sharp'
import { describe, expect, it } from 'vitest'
import { MARK, MARK_SMALL } from '../../src/shared/brand/geometry'

const html = readFileSync('index.html', 'utf8')
const manifest: { icons: { src: string; sizes: string; purpose?: string }[] } = JSON.parse(
  readFileSync('public/manifest.webmanifest', 'utf8'),
)

describe('marca', () => {
  it.each([MARK, MARK_SMALL])('as pontas do Z não tocam o anel (traço $stroke)', ({ box, stroke, ring, z }) => {
    const [x, y] = z.d.match(/[\d.]+/g)!.map(Number)
    const reach = Math.hypot(x - box / 2, y - box / 2) + stroke / 2
    expect(reach).toBeLessThan(ring.r - stroke / 2)
  })

  it('os ícones do manifesto existem no tamanho declarado', async () => {
    expect(manifest.icons.map((i) => i.purpose ?? 'any').sort()).toEqual(['any', 'any', 'maskable', 'maskable', 'monochrome'])
    for (const { src, sizes } of manifest.icons) {
      const { width, height } = await sharp(`public${src}`).metadata()
      expect(`${width}x${height}`, src).toBe(sizes)
    }
  })

  it('os ícones do index.html existem', () => {
    const hrefs = [...html.matchAll(/<link rel="(?:icon|apple-touch-icon)"[^>]*href="([^"]+)"/g)].map((m) => m[1])
    expect(hrefs).toHaveLength(3)
    for (const href of hrefs) expect(readFileSync(`public${href}`).length, href).toBeGreaterThan(0)
  })

  it('o favicon.ico traz 16, 32 e 48 px', () => {
    const ico = readFileSync('public/favicon.ico')
    const sizes = Array.from({ length: ico.readUInt16LE(4) }, (_, i) => ico.readUInt8(6 + i * 16))
    expect(sizes).toEqual([16, 32, 48])
  })
})
