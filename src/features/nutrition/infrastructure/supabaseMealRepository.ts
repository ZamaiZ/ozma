import type { SupabaseClient } from '@supabase/supabase-js'
import { allRows, userId } from '../../../shared/infra/rows'
import { userChannel } from '../../../shared/infra/userChannel'
import type { MealRepository } from '../application/ports'
import type { MealLog } from '../domain/meals'
import type { Menu } from '../domain/menu'

const LOG = 'slot, source, choice, name, kcal, protein_g, carb_g, fat_g, eaten_at'
const toLog = (row: Record<string, any>): MealLog => ({ slot: row.slot, source: row.source, choice: row.choice, name: row.name, kcal: row.kcal, protein: row.protein_g, carb: row.carb_g, fat: row.fat_g, eatenAt: row.eaten_at })

export function supabaseMealRepository(client: SupabaseClient): MealRepository {
  async function menu(): Promise<Menu | null> {
    const { data, error } = await client.from('meal_menus').select('menu').maybeSingle()
    if (error) throw error
    return data ? (data.menu as Menu) : null
  }

  return {
    menu,
    async saveMenu(next) {
      const { error } = await client.from('meal_menus').upsert({ owner_id: await userId(client), version: next.version, menu: next, updated_at: new Date().toISOString() })
      if (error) throw error
    },
    logs: async (day) => (await allRows(client, 'meal_logs', LOG, ['slot'], ['local_date', day])).map(toLog),
    async save(day, { slot, source, choice, name, kcal, protein, carb, fat, eatenAt }) {
      const row = { owner_id: await userId(client), local_date: day, slot, source, choice, name, kcal, protein_g: protein, carb_g: carb, fat_g: fat, eaten_at: eatenAt }
      const { error } = await client.from('meal_logs').upsert(row, { onConflict: 'owner_id,local_date,slot' })
      if (error) throw error
    },
    async remove(day, slot) {
      const { error } = await client.from('meal_logs').delete().eq('local_date', day).eq('slot', slot)
      if (error) throw error
    },
    async exportAll() {
      const [cardapio, registros] = await Promise.all([menu(), allRows(client, 'meal_logs', `local_date, ${LOG}`, ['local_date', 'slot'])])
      return { cardapio, registros }
    },
    watch: userChannel(client).watch,
  }
}
