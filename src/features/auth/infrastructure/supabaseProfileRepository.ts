import type { SupabaseClient } from '@supabase/supabase-js'
import { userChannel } from '../../../shared/infra/userChannel'
import type { ProfileRepository } from '../application/ports'

export function supabaseProfileRepository(client: SupabaseClient): ProfileRepository {
  const userId = async () => (await client.auth.getSession()).data.session?.user.id
  const realtime = userChannel(client)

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
    watch: realtime.watch,
  }
}
