/** Gera o kit da marca (SVG, PNG, favicons e ícones): `node tools/build-icons.ts`. */
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import sharp from 'sharp'
import { MARK, MARK_SMALL, SKINS, VARIANTS, WORD } from '../src/shared/brand/geometry.ts'

const OUT = 'public/img/brand'

type Design = typeof MARK | typeof MARK_SMALL

const mark = (color: string, design: Design = MARK) => {
  const c = design.box / 2
  return (
    `<g fill="none" stroke="${color}" stroke-width="${design.stroke}" stroke-linecap="round" stroke-linejoin="round">` +
    `<circle cx="${c}" cy="${c}" r="${design.ring.r}" stroke-dasharray="${design.ring.dash}" transform="rotate(${design.ring.turn} ${c} ${c})"/>` +
    `<path d="${design.z.d}" transform="rotate(${design.z.turn} ${c} ${c})"/></g>`
  )
}

const word = (color: string) =>
  `<g fill="none" stroke="${color}" stroke-width="${WORD.stroke}" stroke-linecap="round" stroke-linejoin="round">` +
  WORD.circles.map((o) => `<circle cx="${o.cx}" cy="${o.cy}" r="${o.r}"/>`).join('') +
  WORD.paths.map((d) => `<path d="${d}"/>`).join('') +
  `</g>`

/** `size` é a maior dimensão em pixels. */
function svg(width: number, height: number, body: string, size = Math.max(width, height)): string {
  const k = size / Math.max(width, height)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${Math.round(width * k)}" height="${Math.round(height * k)}">${body}</svg>`
}

/** Símbolo no centro de um quadrado; `reach` é o raio do anel em relação ao lado. */
const centered = (side: number, color: string, reach: number, design: Design = MARK) => {
  const k = (side * reach) / (design.ring.r + design.stroke / 2)
  const offset = side / 2 - (design.box / 2) * k
  return `<g transform="translate(${offset} ${offset}) scale(${k})">${mark(color, design)}</g>`
}

type Skin = { bg: string; fg: string }

/** Ícone de app: fundo cheio, sem cantos arredondados (o sistema recorta). */
const icon = (skin: Skin, reach: number, size: number) =>
  svg(1024, 1024, `<rect width="1024" height="1024" fill="${skin.bg}"/>${centered(1024, skin.fg, reach)}`, size)

/** Favicon: cantos arredondados e marca maior, para ler na aba. */
const favicon = (skin: Skin, size: number) => {
  const inner = size <= 32 ? centered(64, skin.fg, 0.46, MARK_SMALL) : centered(64, skin.fg, 0.39)
  return svg(64, 64, `<rect width="64" height="64" rx="14" fill="${skin.bg}"/>${inner}`, size)
}

async function save(path: string, data: string | Buffer) {
  await mkdir(dirname(path), { recursive: true })
  await writeFile(path, data)
}

const png = (source: string) => sharp(Buffer.from(source)).png({ compressionLevel: 9 }).toBuffer()

const savePng = async (path: string, source: string) => save(path, await png(source))

/** Um ICO é um índice seguido dos PNGs. */
function ico(images: { size: number; data: Buffer }[]): Buffer {
  const head = Buffer.alloc(6 + images.length * 16)
  head.writeUInt16LE(1, 2)
  head.writeUInt16LE(images.length, 4)
  let offset = head.length
  images.forEach(({ size, data }, i) => {
    const at = 6 + i * 16
    head.writeUInt8(size, at)
    head.writeUInt8(size, at + 1)
    head.writeUInt16LE(1, at + 4)
    head.writeUInt16LE(32, at + 6)
    head.writeUInt32LE(data.length, at + 8)
    head.writeUInt32LE(offset, at + 12)
    offset += data.length
  })
  return Buffer.concat([head, ...images.map((image) => image.data)])
}

// a pasta só tem arquivos gerados
await rm(OUT, { recursive: true, force: true })

const horizontal = (symbol: string, name: string) => `${mark(symbol)}<g transform="translate(72 5) scale(.96)">${word(name)}</g>`
const vertical = (symbol: string, name: string) =>
  `<g transform="translate(69 4)">${mark(symbol)}</g><g transform="translate(0 78)">${word(name)}</g>`

for (const [variant, [symbol, name]] of Object.entries(VARIANTS)) {
  const pieces: [string, number, number, string, number[]][] = [
    [`brandmark/ozma-brandmark-${variant}`, MARK.box, MARK.box, mark(symbol), [512, 1024]],
    [`wordmark/ozma-wordmark-${variant}`, WORD.width, WORD.height, word(name), []],
    [`lockup/horizontal/ozma-lockup-horizontal-${variant}`, 270, 64, horizontal(symbol, name), []],
    [`lockup/vertical/ozma-lockup-vertical-${variant}`, 202, 138, vertical(symbol, name), []],
  ]
  for (const [path, width, height, body, extra] of pieces) {
    await save(`${OUT}/${path}.svg`, svg(width, height, body))
    await savePng(`${OUT}/${path}.png`, svg(width, height, body, 4096))
    for (const size of extra) await savePng(`${OUT}/${path}-${size}.png`, svg(width, height, body, size))
  }
}

const apps = `${OUT}/app-icons`
for (const [name, skin] of Object.entries(SKINS)) {
  await save(`${apps}/master/ozma-icon-${name}.svg`, icon(skin, 0.31, 1024))
  await savePng(`${apps}/master/ozma-icon-${name}.png`, icon(skin, 0.31, 1024))
  await savePng(`${apps}/ios/${name}-app-store-1024.png`, icon(skin, 0.31, 1024))
  await savePng(`${apps}/ios/${name}-apple-touch-icon-180.png`, icon(skin, 0.31, 180))
  // Android adaptativo: canvas de 108 dp, símbolo dentro dos 66 dp centrais
  await savePng(`${apps}/android/${name}-adaptive-foreground-432.png`, svg(432, 432, centered(432, skin.fg, 0.28)))
  await savePng(`${apps}/android/${name}-adaptive-background-432.png`, svg(432, 432, `<rect width="432" height="432" fill="${skin.bg}"/>`))
  await savePng(`${apps}/android/${name}-google-play-512.png`, icon(skin, 0.31, 512))
  for (const size of [192, 512]) {
    await savePng(`${apps}/pwa/${name}-icon-${size}.png`, icon(skin, 0.31, size))
    // maskable: dentro do raio de 40%, que o Android nunca corta
    await savePng(`${apps}/pwa/${name}-maskable-${size}.png`, icon(skin, 0.3, size))
  }
  for (const size of [16, 24, 32, 48, 64]) await savePng(`${OUT}/favicon/favicon-${name}-${size}x${size}.png`, favicon(skin, size))
}
// ícone temático do Android: só a silhueta, o sistema pinta
await savePng(`${apps}/pwa/monochrome-512.png`, svg(512, 512, centered(512, '#ffffff', 0.3)))

const small = []
for (const size of [16, 32, 48]) {
  const data = await png(favicon(SKINS.verde, size))
  await save(`${OUT}/favicon/favicon-${size}x${size}.png`, data)
  small.push({ size, data })
}
await save('public/favicon.ico', ico(small))
await save('public/favicon.svg', favicon(SKINS.verde, 32))
await save(`${OUT}/favicon/favicon.ico`, ico(small))
await save(`${OUT}/favicon/favicon.svg`, favicon(SKINS.verde, 32))

const tile = (skin: Skin, x: number) =>
  `<g transform="translate(${x} 656)"><rect width="336" height="304" rx="58" fill="${skin.bg}" stroke="#112820" stroke-opacity=".12" stroke-width="2"/>` +
  `<g transform="translate(64 48)">${centered(208, skin.fg, 0.45)}</g></g>`
const sheet = svg(
  1600,
  1024,
  `<rect width="1600" height="1024" fill="#f7fbf8"/>` +
    `<g transform="translate(672 40) scale(4)">${mark(VARIANTS.light[0])}</g>` +
    `<g transform="translate(295 320) scale(5)">${word(VARIANTS.light[1])}</g>` +
    tile(SKINS.verde, 232) +
    tile(SKINS.clara, 632) +
    tile(SKINS.noite, 1032),
)
await save(`${OUT}/preview/ozma-identity.svg`, sheet)
await savePng(`${OUT}/preview/ozma-identity-1600.png`, sheet)
console.log(`Kit da marca gerado em ${OUT}`)
