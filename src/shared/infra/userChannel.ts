import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js'
import { coalesce } from '../lib/coalesce'

type Channel = { watch(onChange: () => void): () => void }
type Shared = WeakMap<SupabaseClient, Channel>

const users: Shared = new WeakMap()
const catalogs: Shared = new WeakMap()

function once(shared: Shared, client: SupabaseClient, topic: (owner: string) => string): Channel {
  let channel = shared.get(client)
  if (!channel) shared.set(client, (channel = create(client, topic)))
  return channel
}

/**
 * O canal privado `user:<id>`, um por conta e dividido por todos os repositórios: o cliente reaproveita
 * canais pelo nome, e fechar e abrir de novo a cada troca de tela devolveria o canal que está saindo.
 */
export const userChannel = (client: SupabaseClient): Channel => once(users, client, (owner) => `user:${owner}`)

/** O canal privado `catalog`, igual para todas as contas membro. */
export const catalogChannel = (client: SupabaseClient): Channel => once(catalogs, client, () => 'catalog')

function create(client: SupabaseClient, topic: (owner: string) => string): Channel {
  const listeners = new Set<() => void>()
  const notify = () => listeners.forEach((listener) => listener())
  let channel: { owner: string; ref: RealtimeChannel } | null = null

  function close() {
    if (channel) void client.removeChannel(channel.ref)
    channel = null
  }

  async function open() {
    const owner = (await client.auth.getSession()).data.session?.user.id
    if (!owner || channel?.owner === owner) return
    await client.realtime.setAuth()
    if (channel?.owner === owner) return
    close()
    const ref = client.channel(topic(owner), { config: { private: true } }).on('broadcast', { event: '*' }, notify)
    channel = { owner, ref }
    ref.subscribe((status) => status === 'SUBSCRIBED' && notify())
  }

  client.auth.onAuthStateChange((event) => {
    // fora do callback: chamar o Supabase aqui dentro trava o cadeado interno de sessão
    if (event === 'SIGNED_OUT') setTimeout(close, 0)
  })

  return {
    watch(onChange) {
      const soon = coalesce(onChange, 120)
      const seen = () => document.visibilityState !== 'hidden' && soon.run()
      listeners.add(soon.run)
      window.addEventListener('focus', soon.run)
      window.addEventListener('online', soon.run)
      document.addEventListener('visibilitychange', seen)
      open().catch(() => {}) // sem tempo real, a tela ainda recarrega ao voltar o foco ou a rede
      return () => {
        listeners.delete(soon.run)
        soon.cancel()
        window.removeEventListener('focus', soon.run)
        window.removeEventListener('online', soon.run)
        document.removeEventListener('visibilitychange', seen)
      }
    },
  }
}
