/** Falha o build quando o JavaScript inicial passa do limite. */
import { readFile } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'

const LIMIT = 180_000

export function initialScripts(html: string): string[] {
  return (html.match(/<(script|link)\b[^>]*>/g) ?? []).flatMap((tag) => {
    const entry = tag.startsWith('<script') && tag.includes('type="module"') ? /\ssrc="([^"]+)"/.exec(tag) : null
    const preload = tag.includes('rel="modulepreload"') ? /\shref="([^"]+)"/.exec(tag) : null
    const url = entry?.[1] ?? preload?.[1]
    return url ? [url] : []
  })
}

async function main() {
  const files = initialScripts(await readFile('dist/index.html', 'utf8'))
  let total = 0
  for (const file of files) total += gzipSync(await readFile(`dist${file}`)).length
  console.log(`JS inicial: ${(total / 1000).toFixed(1)} kB (limite ${LIMIT / 1000} kB)`)
  if (total > LIMIT) process.exit(1)
}

if (process.argv[1]?.replaceAll('\\', '/').endsWith('tools/check-bundle.ts')) await main()
