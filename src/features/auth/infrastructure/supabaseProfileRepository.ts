import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js'
import { coalesce } from '../../../shared/lib/coalesce'
import type { ProfileRepository } from '../application/ports'

export function supabaseProfileRepository(client: SupabaseClient): ProfileRepository {
  const userId = async () => (await client.auth.getSession()).data.session?.user.id

  // Um canal por conta, dividido por quem ouve: o cliente reaproveita canais pelo nome,
  // e fechar e abrir de novo a cada troca de tela devolveria o canal que está saindo.
  const listeners = new Set<() => void>()
  const notify = () => listeners.forEach((listener) => listener())
  let channel: { owner: string; ref: RealtimeChannel } | null = null

  function close() {
    if (channel) void client.removeChannel(channel.ref)
    channel = null
  }

  async function open() {
    const owner = await userId()
    if (!owner || channel?.owner === owner) return
    await client.realtime.setAuth()
    if (channel?.owner === owner) return
    close()
    const ref = client.channel(`user:${owner}`, { config: { private: true } }).on('broadcast', { event: '*' }, notify)
    channel = { owner, ref }
    ref.subscribe((status) => status === 'SUBSCRIBED' && notify())
  }

  client.auth.onAuthStateChange((event) => {
    // fora do callback: chamar o Supabase aqui dentro trava o cadeado interno de sessão
    if (event === 'SIGNED_OUT') setTimeout(close, 0)
  })

  return {
    async load() {
      const { data, error } = await client.from('settings').select('name, birth_date, height_cm').maybeSingle()
      if (error) throw error
      return { name: data?.name ?? '', birthDate: data?.birth_date ?? null, heightCm: data?.height_cm ?? null }
    },
    async save(profile) {
      const owner = await userId()
      if (!owner) throw new Error('sem sessão')
      const { error } = await client.from('settings').upsert({ owner_id: owner, name: profile.name, birth_date: profile.birthDate, height_cm: profile.heightCm })
      if (error) throw error
    },
    async wipe() {
      const { error } = await client.rpc('account_wipe')
      if (error) throw error
    },
    watch(onChange) {
      const soon = coalesce(onChange, 120)
      listeners.add(soon.run)
      window.addEventListener('focus', soon.run)
      window.addEventListener('online', soon.run)
      open().catch(() => {}) // sem tempo real, a tela ainda recarrega ao voltar o foco ou a rede
      return () => {
        listeners.delete(soon.run)
        soon.cancel()
        window.removeEventListener('focus', soon.run)
        window.removeEventListener('online', soon.run)
      }
    },
  }
}
