export type Access = 'loading' | 'anon' | 'member' | 'denied' | 'offline'

/** Quem pode ver o app. Falha de rede nunca desloga nem tira quem já entrou. */
export function resolveAccess(i: { hasSession: boolean; member: boolean | null; failed: boolean; previous: Access }): Access {
  if (!i.hasSession) return 'anon'
  if (i.failed || i.member === null) return i.previous === 'member' ? 'member' : 'offline'
  return i.member ? 'member' : 'denied'
}
