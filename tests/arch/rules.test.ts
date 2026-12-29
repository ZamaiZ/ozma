import { describe, expect, it } from 'vitest'
import { checkImports } from './rules'
import { readSources } from './sources'

const bad = (path: string, code: string) => checkImports([{ path, code }]).length

describe('regras de arquitetura', () => {
  it('domain não importa pacote nem usa API do navegador ou relógio', () => {
    expect(bad('src/features/day/domain/a.ts', `import { x } from 'react'`)).toBe(1)
    expect(bad('src/features/day/domain/a.ts', `export const n = () => Date.now()`)).toBe(1)
    expect(bad('src/features/day/domain/a.ts', `export const w = () => window.innerWidth`)).toBe(1)
    expect(bad('src/features/day/domain/a.ts', `import { y } from '../../../shared/lib/day'`)).toBe(0)
  })
  it('application não importa infrastructure', () => {
    expect(bad('src/features/auth/application/a.ts', `import { g } from '../infrastructure/g'`)).toBe(1)
  })
  it('presentation não fala com o Supabase', () => {
    expect(bad('src/features/auth/presentation/A.tsx', `import { createClient } from '@supabase/supabase-js'`)).toBe(1)
    expect(bad('src/features/auth/presentation/A.tsx', `import { c } from '../../../shared/infra/supabase'`)).toBe(1)
  })
  it('uma funcionalidade não importa tela nem infraestrutura de outra', () => {
    expect(bad('src/features/body/presentation/A.tsx', `import { P } from '../../auth/presentation/P'`)).toBe(1)
    expect(bad('src/features/body/application/a.ts', `import type { Profile } from '../../auth/domain/profile'`)).toBe(0)
  })
  it('shared não conhece features; import() também conta', () => {
    expect(bad('src/shared/ui/A.tsx', `const m = () => import('../../features/auth/presentation/P')`)).toBe(1)
  })
  it('o código do projeto respeita as regras', async () => {
    expect(checkImports(await readSources('src'))).toEqual([])
  })
})
