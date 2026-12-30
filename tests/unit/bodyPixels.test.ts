// @vitest-environment node
import { expect, it } from 'vitest'
import { levelsOfLinks, muscleAt, paint } from '../../src/shared/lib/body/pixels'
import type { BodyImage } from '../../src/shared/lib/body/types'

type Pixel = { m?: number; g?: number; a?: number }

/** Imagem sintética: `look` cinza 255 e o mapa com o músculo (R) e a marca de tendão ou osso (G). */
function img(width: number, pixels: Pixel[]): BodyImage {
  const look = new Uint8ClampedArray(pixels.length * 4)
  const map = new Uint8ClampedArray(pixels.length * 4)
  pixels.forEach(({ m = 0, g = 0, a = 255 }, i) => {
    look.set([255, 255, 255, a], i * 4)
    map.set([m, g, 0, 255], i * 4)
  })
  return { width, height: pixels.length / width, look, map }
}
const fill = (n: number, f: (i: number) => Pixel) => Array.from({ length: n }, (_, i) => f(i))

const row = img(4, [{ m: 1 }, { m: 1, g: 255 }, { g: 128 }, { a: 0 }])

it('pinta nível, tendão e osso, e deixa o vazio transparente', () => {
  const out = paint(row, { theme: 'light', levels: { latissimo: 3 } })
  expect([...out]).toEqual([32, 137, 102, 255, 251, 255, 249, 255, 235, 244, 236, 255, 0, 0, 0, 0])
})

it('quem não está destacado esmaece para o fundo', () => {
  expect(paint(row, { theme: 'light', highlight: ['biceps_longa'] })[0]).toBe(228)
})

it('o destacado ganha contorno na borda', () => {
  const big = img(9, fill(81, (i) => ({ m: i % 9 > 0 && i % 9 < 8 && i > 8 && i < 72 ? 1 : 0 })))
  const out = paint(big, { theme: 'light', highlight: ['latissimo'] })
  const at = (x: number, y: number) => [...out.slice((y * 9 + x) * 4, (y * 9 + x) * 4 + 3)]
  expect(at(1, 4)).toEqual([4, 40, 28])
  expect(at(4, 4)).not.toEqual([4, 40, 28])
})

it('o toque acha o músculo com folga, e nunca no tendão ou fora', () => {
  const grid = img(5, fill(25, (i) => (i === 12 ? { m: 1 } : i === 0 ? { m: 2, g: 255 } : {})))
  expect(muscleAt(grid, 2, 2, 0)).toBe('latissimo')
  expect(muscleAt(grid, 3, 2, 0)).toBeNull()
  expect(muscleAt(grid, 3, 2, 2)).toBe('latissimo')
  expect(muscleAt(grid, 0, 0, 0)).toBeNull()
  expect(muscleAt(grid, -10, 2, 1)).toBeNull()
})

it('principal acende mais que auxiliar', () => {
  expect(levelsOfLinks([{ muscle: 'latissimo', role: 'principal' }, { muscle: 'braquial', role: 'auxiliar' }])).toEqual({ latissimo: 3, braquial: 1 })
})

it('toque no tendão só abre o dono dele, nunca o vizinho mais perto', () => {
  // vizinho (1), tendão do músculo 2, vão sem músculo, músculo 2
  const strip = img(5, [{ m: 1 }, { m: 2, g: 255 }, {}, {}, { m: 2 }])
  expect(muscleAt(strip, 1, 0, 4)).toBe('redondo_maior')
  // sem a barriga do dono ao alcance, não escolhe ninguém
  expect(muscleAt(strip, 1, 0, 2)).toBeNull()
})

it('toque em osso ou em tendão sem dono usa uma folga bem menor', () => {
  const strip = img(6, [{ m: 1 }, { g: 128 }, { g: 128 }, { g: 128 }, { g: 255 }, {}])
  expect(muscleAt(strip, 1, 0, 3)).toBe('latissimo')
  expect(muscleAt(strip, 3, 0, 3)).toBeNull()
  expect(muscleAt(strip, 4, 0, 4)).toBeNull()
  // fora do desenho e do músculo a folga continua inteira: músculo fino se alcança pela borda
  expect(muscleAt(strip, 5, 0, 5)).toBe('latissimo')
})
