/**
 * Gera as imagens da figura do corpo a partir do atlas Z-Anatomy (os FBX ficam fora do git):
 * `node --max-old-space-size=8192 tools/build-body.ts <MuscularSystem100.fbx> [SkeletalSystem100.fbx]`
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'
import { MUSCLE_IDS } from '../src/shared/lib/muscles.ts'
import { hidden, isBone } from './body/atlas.ts'
import { load } from './body/load.ts'
import { HEIGHT, render, WIDTH, type ViewName } from './body/raster.ts'

const TO = 'public/img/body'
const INDEX = 'src/shared/lib/body/index.json'
const THUMB = { width: 150, height: 355 }

const LICENSE = `Imagens do corpo (relevo e mapa) geradas a partir de:

- BodyParts3D, © The Database Center for Life Science (DBCLS), licença CC BY-SA 2.1 JP
  https://creativecommons.org/licenses/by-sa/2.1/jp/
- Z-Anatomy (https://www.z-anatomy.com), licença CC BY-SA 4.0
  https://creativecommons.org/licenses/by-sa/4.0/

As imagens desta pasta são obras derivadas e são compartilhadas sob CC BY-SA 4.0.
`

const [muscular, skeletal] = process.argv.slice(2)
if (!muscular) {
  console.error('uso: node --max-old-space-size=8192 tools/build-body.ts <MuscularSystem100.fbx> [SkeletalSystem100.fbx]')
  process.exit(1)
}

const meshes = (await load(muscular)).filter((mesh) => !hidden(mesh))
const bones = skeletal ? (await load(skeletal)).filter(isBone) : []
console.log(`${meshes.length} malhas de músculo, ${bones.length} de osso`)

mkdirSync(TO, { recursive: true })
mkdirSync('src/shared/lib/body', { recursive: true })

/** `[pontos, x0, y0, x1, y1]` de cada músculo visível na vista. */
function summary(map: Uint8ClampedArray, look: Uint8ClampedArray) {
  const found: (number[] | undefined)[] = []
  for (let i = 0; i < WIDTH * HEIGHT; i++) {
    const muscle = map[i * 4]
    // tendão e osso não contam, nem o que ficou transparente
    if (!muscle || map[i * 4 + 1] !== 0 || !look[i * 4 + 3]) continue
    const x = i % WIDTH
    const y = (i / WIDTH) | 0
    const box = (found[muscle - 1] ??= [0, x, y, x, y])
    box[0]++
    box[1] = Math.min(box[1], x)
    box[2] = Math.min(box[2], y)
    box[3] = Math.max(box[3], x)
    box[4] = Math.max(box[4], y)
  }
  return Object.fromEntries(MUSCLE_IDS.flatMap((id, i) => (found[i] ? [[id, found[i]]] : [])))
}

const raw = (data: Uint8ClampedArray) => sharp(Buffer.from(data.buffer), { raw: { width: WIDTH, height: HEIGHT, channels: 4 } })
const views: Record<string, unknown> = {}
const silhouettes: Record<string, Uint8Array> = {}

for (const name of ['front-sup', 'back-sup', 'front-deep', 'back-deep'] as ViewName[]) {
  const side = name.split('-')[0]
  const picture = render(meshes, bones, name, silhouettes[side])
  if (name.endsWith('sup')) silhouettes[side] = picture.solid

  const look = { quality: 80, alphaQuality: 90 }
  await raw(picture.look).webp(look).toFile(join(TO, `${name}-look.webp`))
  await raw(picture.look).resize(THUMB.width, THUMB.height).webp(look).toFile(join(TO, `${name}-thumb-look.webp`))
  // o mapa é dado, não imagem: sem perda e, na miniatura, sem misturar vizinhos
  await raw(picture.map).removeAlpha().png({ compressionLevel: 9 }).toFile(join(TO, `${name}-map.png`))
  await raw(picture.map).removeAlpha().resize(THUMB.width, THUMB.height, { kernel: 'nearest' }).png({ compressionLevel: 9 }).toFile(join(TO, `${name}-thumb-map.png`))
  views[name] = summary(picture.map, picture.look)
  console.log(name)
}

writeFileSync(INDEX, `${JSON.stringify({ width: WIDTH, height: HEIGHT, thumb: THUMB, muscles: MUSCLE_IDS, views })}\n`)
writeFileSync(join(TO, 'LICENSE.txt'), LICENSE)
console.log(`imagens em ${TO} e índice em ${INDEX}`)
