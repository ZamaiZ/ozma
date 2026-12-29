import { expect, it } from 'vitest'
import { deployEnvProblem } from '../../tools/check-env'

it('na Vercel, sem as variáveis do Supabase o build falha; no computador, não', () => {
  expect(deployEnvProblem({ VERCEL: '1' })).toContain('VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY')
  expect(deployEnvProblem({ VERCEL: '1', VITE_SUPABASE_URL: 'https://x.supabase.co', VITE_SUPABASE_ANON_KEY: 'k' })).toBeNull()
  expect(deployEnvProblem({})).toBeNull()
})
