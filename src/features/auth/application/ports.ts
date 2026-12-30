import type { AuthFailure } from '../domain/messages'
import type { Profile } from '../domain/profile'

export type { AuthFailure, Profile }
export type Session = { userId: string; email: string }
export type Passkey = { id: string; name: string | null; createdAt: string; lastUsedAt: string | null }

/** O que o app precisa de quem autentica. Os métodos que falham lançam um `AuthFailure`. */
export interface AuthGateway {
  /** `null` sem sessão. Lança quando a rede impede saber. */
  session(): Promise<Session | null>
  onSessionChange(listener: (event: 'in' | 'out' | 'recovery') => void): () => void
  /** Lança quando a rede falha. */
  isMember(): Promise<boolean>
  /** A conta que administra o catálogo. Lança quando a rede falha. */
  isAdmin(): Promise<boolean>
  signupOpen(): Promise<boolean>
  signIn(email: string, password: string): Promise<void>
  signUp(email: string, password: string): Promise<'signed-in' | 'confirm-email'>
  sendPasswordReset(email: string): Promise<void>
  updatePassword(password: string): Promise<void>
  /** Sai só deste aparelho; funciona sem rede. */
  signOut(): Promise<void>
  passkeys: {
    signIn(): Promise<void>
    register(): Promise<void>
    list(): Promise<Passkey[]>
    rename(id: string, name: string): Promise<void>
    remove(id: string): Promise<void>
  }
}

export interface ProfileRepository {
  /** Sem linha gravada: nome vazio e o resto `null`. */
  load(): Promise<Profile>
  save(profile: Profile): Promise<void>
  /** Apaga os dados de quem está conectado. */
  wipe(): Promise<void>
  /** Avisa quando algo mudou, aqui ou em outro aparelho. Devolve como parar de ouvir. */
  watch(onChange: () => void): () => void
}
