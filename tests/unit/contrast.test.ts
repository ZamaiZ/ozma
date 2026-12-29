import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

const css = readFileSync('src/shared/theme/tokens.css', 'utf8')

function tokens(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`)
  expect(start, selector).toBeGreaterThanOrEqual(0)
  const block = css.slice(start, css.indexOf('}', start))
  return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]))
}

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))

const luminance = (color: number[]) => {
  const [r, g, b] = color.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

const ratio = (a: number[], b: number[]) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

const mix = (over: number[], under: number[], share: number) => over.map((v, i) => v * share + under[i] * (1 - share))

it.each(['claro', 'escuro'])('o texto é legível no tema %s', (name) => {
  const t = { ...tokens(':root'), ...(name === 'escuro' ? tokens(":root[data-theme='dark']") : {}) }
  const bg = rgb(t.bg)
  const spot = mix(rgb(t['mist-1']), bg, parseFloat(t.mist) / 100)
  const pairs: [string, number][] = [
    ['ink/bg', ratio(rgb(t.ink), bg)],
    ['mu/bg', ratio(rgb(t.mu), bg)],
    ['mu/névoa', ratio(rgb(t.mu), spot)],
    ['on/pri', ratio(rgb(t.on), rgb(t.pri))],
    ['pri/bg', ratio(rgb(t.pri), bg)],
  ]
  for (const [pair, value] of pairs) expect(value, pair).toBeGreaterThanOrEqual(4.5)
})
