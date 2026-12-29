/** Duas letras para o avatar, a partir do nome ou do email. */
export function initials(nameOrEmail: string): string {
  const parts = (nameOrEmail.split('@')[0] ?? '').split(/[._\-+\s]+/).filter(Boolean)
  if (parts.length === 0) return 'EU'
  return (parts[0][0] + (parts[1]?.[0] ?? parts[0][1] ?? '')).toUpperCase()
}
