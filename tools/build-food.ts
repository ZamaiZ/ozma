/** Converte as fotos recortadas em WebP para o app: `node tools/build-food.ts`. A origem fica fora do git. */
import { mkdir, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import sharp from 'sharp'
import { BASE_MENU } from '../src/features/nutrition/domain/baseMenu.ts'
import { PREP } from '../src/features/nutrition/domain/kitchen.ts'

const FROM = 'docs/superpowers/mockups/food-real/itens'
const TO = 'public/img/food'

const { breakfast, snack, quick, proteins, carbs, fixed, fruits } = BASE_MENU
const used = new Set([
  ...[...breakfast, ...snack, quick, ...proteins, ...carbs, ...fixed.items, ...fruits].map((i) => i.photo),
  ...PREP.flatMap((d) => d.items.map((i) => i.photo)),
  'panela-de-pressao',
  'molho-de-iogurte',
  'lentilha',
])

// os arquivos se chamam `NN-nome.png`, separados em pastas
const sources = new Map<string, string>()
for (const folder of await readdir(FROM)) {
  for (const file of await readdir(join(FROM, folder))) sources.set(file.replace(/^\d+-/, '').replace(/\.png$/, ''), join(FROM, folder, file))
}

await mkdir(TO, { recursive: true })
for (const photo of used) {
  const source = sources.get(photo)
  if (!source) throw new Error(`sem a foto "${photo}" em ${FROM}`)
  await sharp(source).resize(384, 384, { fit: 'inside' }).webp({ quality: 82 }).toFile(join(TO, `${photo}.webp`))
}
console.log(`${used.size} fotos em ${TO}`)
