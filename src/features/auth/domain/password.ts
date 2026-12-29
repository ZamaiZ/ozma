export const normalizeEmail = (email: string) => email.trim().toLowerCase()

/** O que impede a senha nova, ou `null` se ela serve. */
export function passwordProblem(next: string, again: string, current?: string): string | null {
  if (next.length < 8) return 'Use pelo menos 8 caracteres.'
  if (next !== again) return 'As senhas não são iguais.'
  if (current !== undefined && next === current) return 'A nova senha precisa ser diferente da atual.'
  return null
}
