import type { SupabaseClient } from '@supabase/supabase-js'
import { allRows, userId } from '../../../shared/infra/rows'
import { userChannel } from '../../../shared/infra/userChannel'
import type { SleepRepository } from '../application/ports'
import type { Night, Targets } from '../domain/sleep'

const NIGHT = 'id, slept_at, woke_at'
const iso = (value: string) => new Date(value).toISOString()
const toNight = (row: Record<string, any>): Night => ({ id: row.id, sleptAt: iso(row.slept_at), wokeAt: row.woke_at && iso(row.woke_at) })
/** O Postgres devolve `HH:MM:SS`. */
const hhmm = (time: string | null | undefined) => time?.slice(0, 5) ?? null

export function supabaseSleepRepository(client: SupabaseClient): SleepRepository {
  async function targets(): Promise<Targets> {
    const { data, error } = await client.from('settings').select('sleep_time, wake_time').maybeSingle()
    if (error) throw error
    return { sleep: hhmm(data?.sleep_time), wake: hhmm(data?.wake_time) }
  }

  return {
    async nights(dates) {
      const { data, error } = await client.from('sleep_logs').select(NIGHT).in('night', dates).order('woke_at')
      if (error) throw error
      return data.map(toNight)
    },
    async openNight() {
      const { data, error } = await client.from('sleep_logs').select(NIGHT).is('woke_at', null).maybeSingle()
      if (error) throw error
      return data && toNight(data)
    },
    async insert({ sleptAt, wokeAt }) {
      const { data, error } = await client.from('sleep_logs').insert({ slept_at: sleptAt, woke_at: wokeAt }).select('id').single()
      if (error) throw error
      return data.id
    },
    async update(id, { sleptAt, wokeAt }) {
      // chave ausente não vai no pedido: `undefined` some no JSON, `null` reabre a noite
      const { error } = await client.from('sleep_logs').update({ slept_at: sleptAt, woke_at: wokeAt }).eq('id', id)
      if (error) throw error
    },
    async remove(id) {
      const { error } = await client.from('sleep_logs').delete().eq('id', id)
      if (error) throw error
    },
    targets,
    async saveTargets({ sleep, wake }) {
      const { error } = await client.from('settings').upsert({ owner_id: await userId(client), sleep_time: sleep, wake_time: wake })
      if (error) throw error
    },
    async exportAll() {
      const [noites, horarios] = await Promise.all([allRows(client, 'sleep_logs', `${NIGHT}, night`, ['slept_at', 'id']), targets()])
      return { noites, horarios }
    },
    watch: userChannel(client).watch,
  }
}
