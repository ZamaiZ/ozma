import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { SourceFile } from './rules'

/** Todo o código de `dir`, com caminhos a partir da raiz e barras normais. */
export async function readSources(dir: string): Promise<SourceFile[]> {
  const names = await readdir(dir, { recursive: true })
  const code = names.map((n) => n.replaceAll('\\', '/')).filter((n) => /\.tsx?$/.test(n))
  return Promise.all(code.map(async (n) => ({ path: `${dir}/${n}`, code: await readFile(join(dir, n), 'utf8') })))
}
