import type { SupabaseClient } from '@supabase/supabase-js'
import type { AuthGateway } from '../application/ports'

const check = (result: { error: unknown }) => {
  if (result.error) throw result.error
}

export function supabaseAuthGateway(client: SupabaseClient): AuthGateway {
  const to = (path: string) => `${window.location.origin}${path}`
  return {
    async session() {
      const { data, error } = await client.auth.getSession()
      // sem rede a sessão guardada continua valendo: isso é falha, não é "sem sessão"
      if (error?.name === 'AuthRetryableFetchError') throw error
      const s = data.session
      return s ? { userId: s.user.id, email: s.user.email ?? '' } : null
    },
    onSessionChange(listener) {
      const { data } = client.auth.onAuthStateChange((event) => {
        const kind = event === 'SIGNED_OUT' ? 'out' : event === 'SIGNED_IN' ? 'in' : event === 'PASSWORD_RECOVERY' ? 'recovery' : null
        // fora do callback: chamar o Supabase aqui dentro trava o cadeado interno de sessão
        if (kind) setTimeout(() => listener(kind), 0)
      })
      return () => data.subscription.unsubscribe()
    },
    async isMember() {
      const { data, error } = await client.rpc('is_member')
      if (error) throw error
      return data === true
    },
    async isAdmin() {
      const { data, error } = await client.rpc('is_admin')
      if (error) throw error
      return data === true
    },
    async signupOpen() {
      const { data, error } = await client.rpc('signup_open')
      if (error) throw error
      return data === true
    },
    async signIn(email, password) {
      check(await client.auth.signInWithPassword({ email, password }))
    },
    async signUp(email, password) {
      const { data, error } = await client.auth.signUp({ email, password, options: { emailRedirectTo: to('/') } })
      if (error) throw error
      return data.session ? 'signed-in' : 'confirm-email'
    },
    async sendPasswordReset(email) {
      check(await client.auth.resetPasswordForEmail(email, { redirectTo: to('/nova-senha') }))
    },
    async updatePassword(password) {
      check(await client.auth.updateUser({ password }))
    },
    async signOut() {
      check(await client.auth.signOut({ scope: 'local' }))
    },
    passkeys: {
      async signIn() {
        check(await client.auth.signInWithPasskey())
      },
      async register() {
        check(await client.auth.registerPasskey())
      },
      async list() {
        const { data, error } = await client.auth.passkey.list()
        if (error) throw error
        return data.map((p) => ({ id: p.id, name: p.friendly_name ?? null, createdAt: p.created_at, lastUsedAt: p.last_used_at ?? null }))
      },
      async rename(id, name) {
        check(await client.auth.passkey.update({ passkeyId: id, friendlyName: name }))
      },
      async remove(id) {
        check(await client.auth.passkey.delete({ passkeyId: id }))
      },
    },
  }
}
