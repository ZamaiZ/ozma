/** Falha o build na Vercel quando faltam as variáveis que vão para o navegador. */
const REQUIRED = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY']

export function deployEnvProblem(env: Record<string, string | undefined>): string | null {
  // no computador valem os arquivos .env, que o Vite lê sozinho
  if (!env.VERCEL) return null
  const missing = REQUIRED.filter((key) => !env[key])
  return missing.length ? `Faltam variáveis na Vercel: ${missing.join(', ')}. Sem elas o app publicado não acha o banco.` : null
}

if (process.argv[1]?.replaceAll('\\', '/').endsWith('tools/check-env.ts')) {
  const problem = deployEnvProblem(process.env)
  if (problem) {
    console.error(problem)
    process.exit(1)
  }
}
