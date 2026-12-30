/**
 * Gera o modelo 3D e as imagens da figura do corpo a partir do atlas Z-Anatomy (os FBX ficam fora do git):
 * `node --max-old-space-size=8192 tools/build-body.ts <MuscularSystem100.fbx> <SkeletalSystem100.fbx> <Regions of human body100.fbx>`
 */
import { createHash } from 'node:crypto'
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'
import { MUSCLE_IDS } from '../src/shared/lib/muscles.ts'
import { assemble } from './body3d/assemble.ts'
import { flatten } from './body3d/flat.ts'
import { buildGeometry } from './body3d/geometry.ts'
import { packModel } from './body3d/pack.ts'
import { HEIGHT, render, WIDTH, type ViewName } from './body/raster.ts'

const TO = 'public/img/body'
const INDEX = 'src/shared/lib/body/index.json'
const TO_3D = 'public/img/body3d'
const INDEX_3D = 'src/shared/lib/body3d/index.json'
const THUMB = { width: 150, height: 355 }

const licenseOf = (from: string, shared: string) => `${from}

- BodyParts3D, © The Database Center for Life Science (DBCLS), licença CC BY-SA 2.1 JP
  https://creativecommons.org/licenses/by-sa/2.1/jp/
- Z-Anatomy (https://www.z-anatomy.com), licença CC BY-SA 4.0
  https://creativecommons.org/licenses/by-sa/4.0/

${shared} sob CC BY-SA 4.0.
`

const [muscular, skeletal, regions] = process.argv.slice(2)
if (!muscular || !skeletal || !regions) {
  console.error('uso: node --max-old-space-size=8192 tools/build-body.ts <MuscularSystem100.fbx> <SkeletalSystem100.fbx> <Regions of human body100.fbx>')
  process.exit(1)
}

const atlas = await assemble({ muscular, skeletal, regions })
const model = packModel(await buildGeometry(atlas))
const hash = createHash('sha256').update(model).digest('hex').slice(0, 10)
mkdirSync(TO_3D, { recursive: true })
for (const old of readdirSync(TO_3D)) if (/^corpo-.*\.bin$/.test(old)) rmSync(join(TO_3D, old))
writeFileSync(join(TO_3D, `corpo-${hash}.bin`), model)
writeFileSync(join(TO_3D, 'LICENSE.txt'), licenseOf('O modelo 3D do corpo foi gerado a partir de:', 'O modelo desta pasta é obra derivada e é compartilhado'))
mkdirSync('src/shared/lib/body3d', { recursive: true })
writeFileSync(INDEX_3D, `${JSON.stringify({ file: `/img/body3d/corpo-${hash}.bin`, hash, bytes: model.length })}\n`)
console.log(`modelo em ${TO_3D}: ${(model.length / 1e6).toFixed(2)} MB`)

const { meshes, bones } = flatten(atlas)
console.log(`imagens: ${meshes.length} malhas de músculo, ${bones.length} de osso`)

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
writeFileSync(join(TO, 'LICENSE.txt'), licenseOf('Imagens do corpo (relevo e mapa) geradas a partir de:', 'As imagens desta pasta são obras derivadas e são compartilhadas'))
console.log(`imagens em ${TO} e índice em ${INDEX}`)
