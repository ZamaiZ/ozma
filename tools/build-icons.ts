/** Gera os ícones do app: `node tools/build-icons.ts`. */
import { mkdir } from 'node:fs/promises'
import sharp from 'sharp'

const OUT = 'public/img/pwa'

/** Três anéis no centro; `reach` é o raio do anel de fora em relação ao lado do quadrado. */
function rings(size: number, reach: number): Buffer {
  const c = size / 2
  const r = size * reach
  const ring = (scale: number, opacity: number) =>
    `<circle cx="${c}" cy="${c}" r="${r * scale}" fill="none" stroke="#c6eeda" stroke-width="${r * 0.17}" stroke-opacity="${opacity}"/>`
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><rect width="${size}" height="${size}" fill="#1d7357"/>${ring(1, 1)}${ring(0.65, 0.8)}${ring(0.3, 0.6)}</svg>`,
  )
}

// o maskable guarda os anéis dentro dos 80% centrais, que o Android nunca corta
const ICONS: [string, number, number][] = [
  ['icon-192', 192, 0.36],
  ['icon-512', 512, 0.36],
  ['maskable-512', 512, 0.3],
  ['apple-touch-180', 180, 0.34],
]

await mkdir(OUT, { recursive: true })
for (const [name, size, reach] of ICONS) await sharp(rings(size, reach)).png().toFile(`${OUT}/${name}.png`)
console.log(`${ICONS.length} ícones em ${OUT}`)
