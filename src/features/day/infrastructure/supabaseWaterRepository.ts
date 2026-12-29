import type { SupabaseClient } from '@supabase/supabase-js'
import { allRows, userId } from '../../../shared/infra/rows'
import { userChannel } from '../../../shared/infra/userChannel'
import type { WaterRepository } from '../application/ports'
import { WATER_DEFAULTS, type WaterLog, type WaterSettings } from '../domain/water'

const LOG = 'id, amount_ml, goal_ml'
const toLog = (row: Record<string, any>): WaterLog => ({ id: row.id, ml: row.amount_ml, goalMl: row.goal_ml })

export function supabaseWaterRepository(client: SupabaseClient): WaterRepository {
  async function settings(): Promise<WaterSettings> {
    const { data, error } = await client.from('settings').select('water_goal_ml, water_bottle_ml, water_sip_ml').maybeSingle()
    if (error) throw error
    return data ? { goalMl: data.water_goal_ml, bottleMl: data.water_bottle_ml, sipMl: data.water_sip_ml } : { ...WATER_DEFAULTS }
  }

  return {
    logs: async (day) => (await allRows(client, 'water_logs', LOG, ['created_at', 'id'], ['local_date', day])).map(toLog),
    async add({ id, day, ml, goalMl }) {
      const { error } = await client.from('water_logs').insert({ id, local_date: day, amount_ml: ml, goal_ml: goalMl })
      if (error) throw error
    },
    async remove(id) {
      const { error } = await client.from('water_logs').delete().eq('id', id)
      if (error) throw error
    },
    settings,
    async saveSettings({ goalMl, bottleMl, sipMl }) {
      const { error } = await client.from('settings').upsert({ owner_id: await userId(client), water_goal_ml: goalMl, water_bottle_ml: bottleMl, water_sip_ml: sipMl })
      if (error) throw error
    },
    async exportAll() {
      const [lancamentos, ajustes] = await Promise.all([allRows(client, 'water_logs', `${LOG}, local_date, created_at`, ['created_at', 'id']), settings()])
      return { lancamentos, ajustes }
    },
    watch: userChannel(client).watch,
  }
}
