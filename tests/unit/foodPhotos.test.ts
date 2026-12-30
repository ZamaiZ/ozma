// @vitest-environment node
import { existsSync, statSync } from 'node:fs'
import { expect, it } from 'vitest'
import { BASE_MENU } from '../../src/features/nutrition/domain/baseMenu'
import { PREP } from '../../src/features/nutrition/domain/kitchen'

const { breakfast, snack, quick, proteins, carbs, fixed, fruits } = BASE_MENU
const used = [
  ...[...breakfast, ...snack, quick, ...proteins, ...carbs, ...fixed.items, ...fruits].map((i) => i.photo),
  ...PREP.flatMap((d) => d.items.map((i) => i.photo)),
  // a Cozinha mostra estas três ao lado do texto
  'panela-de-pressao',
  'molho-de-iogurte',
  'lentilha',
]

it('toda foto citada no cardápio e na Cozinha está no app, com até 60 kB', () => {
  const missing = [...new Set(used)].filter((photo) => !existsSync(`public/img/food/${photo}.webp`))
  expect(missing).toEqual([])
  for (const photo of used) expect(statSync(`public/img/food/${photo}.webp`).size, photo).toBeLessThanOrEqual(60 * 1024)
})
