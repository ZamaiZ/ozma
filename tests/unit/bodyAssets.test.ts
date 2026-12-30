// @vitest-environment node
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import sharp from 'sharp'
import { expect, it } from 'vitest'
import { MUSCLE_IDS } from '../../src/shared/lib/muscles'

const VIEWS = ['front-sup', 'back-sup', 'front-deep', 'back-deep']
const dir = 'public/img/body'
const index = () => JSON.parse(readFileSync('src/shared/lib/body/index.json', 'utf8'))

/** Contagem comparável entre resoluções (base 760×1800 da prova). */
const seen = (view: string, id: string) => {
  const i = index()
  return ((i.views[view][id]?.[0] ?? 0) * 760 * 1800) / (i.width * i.height)
}

it('o índice segue a lista de músculos e a figura é nítida', () => {
  expect(index().muscles).toEqual([...MUSCLE_IDS])
  expect(index().width).toBeGreaterThanOrEqual(900)
})

it('todo músculo aparece em alguma vista', () => {
  for (const id of MUSCLE_IDS) expect(Math.max(...VIEWS.map((v) => seen(v, id))), id).toBeGreaterThanOrEqual(1500)
})

it('o reto abdominal se vê pela frente', () => expect(seen('front-sup', 'reto_abdominal')).toBeGreaterThan(20000))

it('na vista profunda, o reto abdominal e o piramidal saem junto com o que cobre', () => expect(seen('front-deep', 'reto_abdominal')).toBe(0))

it('as imagens existem e somam até 1 MB', () => {
  for (const v of VIEWS) for (const f of ['look.webp', 'map.png', 'thumb-look.webp', 'thumb-map.png']) expect(existsSync(`${dir}/${v}-${f}`), `${v}-${f}`).toBe(true)
  expect(readdirSync(dir).reduce((sum, f) => sum + statSync(`${dir}/${f}`).size, 0)).toBeLessThanOrEqual(1_000_000)
})

it('na vista profunda, o contorno do corpo fica apagado ao fundo, em cinza médio', async () => {
  const data = await sharp(`${dir}/front-deep-look.webp`).ensureAlpha().raw().toBuffer()
  let ghost = 0
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 70 && data[i + 3] < 110 && Math.abs(data[i] - 153) < 12) ghost++
  expect(ghost).toBeGreaterThan(2000)
})

it('os créditos acompanham as imagens', () => {
  const license = readFileSync(`${dir}/LICENSE.txt`, 'utf8')
  for (const part of ['BodyParts3D', 'CC BY-SA 2.1 JP', 'Z-Anatomy', 'CC BY-SA 4.0']) expect(license).toContain(part)
})
