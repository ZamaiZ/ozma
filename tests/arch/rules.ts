/** Regra de dependência: presentation → application → domain; infrastructure implementa as portas. */
import { posix } from 'node:path'

export type SourceFile = { path: string; code: string }

type Place =
  | { area: 'app' }
  | { area: 'shared'; sub: string }
  | { area: 'feature'; feature: string; layer: string }
  | { area: 'outside' }

const LAYERS = ['domain', 'application', 'infrastructure', 'presentation']
const IMPORT = /\b(?:from|import)\s*\(?\s*['"]([^'"\n]+)['"]/g
const FORBIDDEN: [RegExp, string][] = [
  [/\bwindow\./, 'window'],
  [/\bdocument\./, 'document'],
  [/\blocalStorage\b/, 'localStorage'],
  [/\bnavigator\./, 'navigator'],
  [/\bDate\.now\(/, 'Date.now('],
  [/\bnew Date\(\)/, 'new Date()'],
]

function placeOf(path: string): Place {
  if (!path.startsWith('src/')) return { area: 'outside' }
  const [, first, second, third] = path.split('/')
  if (first === 'shared') return { area: 'shared', sub: second ?? '' }
  if (first === 'features') return { area: 'feature', feature: second ?? '', layer: third ?? '' }
  return { area: 'app' }
}

const isPure = (p: Place) => (p.area === 'shared' && p.sub === 'lib') || (p.area === 'feature' && p.layer === 'domain')

function allowed(from: Place, to: Place): boolean {
  if (from.area === 'app') return true
  if (from.area === 'shared') return to.area === 'shared' && (from.sub !== 'lib' || to.sub === 'lib')
  if (from.area !== 'feature' || to.area === 'app' || to.area === 'outside') return false

  const own = to.area === 'feature' && to.feature === from.feature
  const core = to.area === 'feature' && (to.layer === 'domain' || to.layer === 'application')
  const lib = to.area === 'shared' && to.sub === 'lib'

  switch (from.layer) {
    case 'domain':
      return lib || (own && to.area === 'feature' && to.layer === 'domain')
    case 'application':
      return lib || core
    case 'infrastructure':
      return to.area === 'shared' || core || (own && to.area === 'feature' && to.layer === 'infrastructure')
    case 'presentation':
      return (to.area === 'shared' && to.sub !== 'infra') || core || (own && to.area === 'feature' && to.layer === 'presentation')
    default:
      return false
  }
}

function packageAllowed(from: Place, name: string): boolean {
  if (isPure(from) || (from.area === 'feature' && from.layer === 'application')) return false
  if (from.area === 'feature' && from.layer === 'presentation') return !name.startsWith('@supabase/')
  return true
}

export function checkImports(files: SourceFile[]): string[] {
  const found: string[] = []
  for (const { path, code } of files) {
    const from = placeOf(path)
    const bare = code.replace(/\/\*[\s\S]*?\*\/|(?<!:)\/\/.*$/gm, '')
    if (from.area === 'feature' && !LAYERS.includes(from.layer)) found.push(`${path}: fora das camadas`)
    if (isPure(from))
      for (const [pattern, name] of FORBIDDEN) if (pattern.test(bare)) found.push(`${path}: usa ${name}`)
    for (const [, spec] of bare.matchAll(IMPORT)) {
      const ok = spec.startsWith('.')
        ? allowed(from, placeOf(posix.join(posix.dirname(path), spec)))
        : packageAllowed(from, spec)
      if (!ok) found.push(`${path}: não pode importar ${spec}`)
    }
  }
  return found
}
