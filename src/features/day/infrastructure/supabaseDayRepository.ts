import type { SupabaseClient } from '@supabase/supabase-js'
import { userChannel } from '../../../shared/infra/userChannel'
import { DayError, type DayRepository } from '../application/ports'
import type { Period } from '../domain/essentials'
import type { Item } from '../domain/item'

/** O máximo que o PostgREST devolve por pedido. */
const PAGE = 1000

const ITEM = 'id, kind, title, nickname, block, time_of_day, position, active'
const PERIOD = 'id, item_id, valid_from, valid_until'

type Failure = { message: string } | null
const check = (error: Failure) => {
  if (!error) return
  throw error.message.includes('essentials_limit') ? new DayError('São no máximo 3 essenciais.') : error
}

const toItem = ({ time_of_day, ...row }: Record<string, any>) => ({ ...row, time: time_of_day?.slice(0, 5) ?? null }) as Item
const toPeriod = (row: Record<string, any>): Period => ({ id: row.id, itemId: row.item_id, validFrom: row.valid_from, validUntil: row.valid_until })

export function supabaseDayRepository(client: SupabaseClient): DayRepository {
  const realtime = userChannel(client)

  /** Todas as linhas, em páginas: a exportação passa do máximo por pedido em poucos meses. */
  async function all(table: string, columns: string, order: string[], only?: [column: string, value: string]): Promise<Record<string, any>[]> {
    const rows: Record<string, any>[] = []
    for (;;) {
      let query = client.from(table).select(columns)
      if (only) query = query.eq(...only)
      for (const column of order) query = query.order(column)
      const { data, error } = await query.range(rows.length, rows.length + PAGE - 1)
      check(error)
      rows.push(...(data as unknown as Record<string, any>[]))
      if (data!.length < PAGE) return rows
    }
  }

  const items = async () => (await all('items', ITEM, ['position', 'id'])).map(toItem)
  const periods = async () => (await all('essential_periods', PERIOD, ['valid_from', 'id'])).map(toPeriod)

  return {
    items,
    periods,
    async read(day) {
      const [list, essential, checked, used] = await Promise.all([items(), periods(), all('checkins', 'item_id', ['item_id'], ['local_date', day]), all('urge_events', 'item_id', ['id'], ['local_date', day])])
      return { items: list, periods: essential, checked: checked.map((r) => r.item_id), used: used.map((r) => r.item_id) }
    },
    async addItem({ time, ...item }) {
      const { data, error } = await client.from('items').insert({ ...item, time_of_day: time }).select('id').single()
      check(error)
      return data!.id
    },
    async updateItem(id, { time, ...patch }) {
      // `time` ausente não vai no pedido: `undefined` some no JSON
      check((await client.from('items').update({ ...patch, time_of_day: time }).eq('id', id)).error)
    },
    async removeItem(id) {
      check((await client.from('items').delete().eq('id', id)).error)
    },
    async openPeriod(itemId, from) {
      check((await client.from('essential_periods').insert({ item_id: itemId, valid_from: from })).error)
    },
    async setPeriodEnd(periodId, until) {
      check((await client.from('essential_periods').update({ valid_until: until }).eq('id', periodId)).error)
    },
    async check(itemId, day) {
      check((await client.from('checkins').upsert({ item_id: itemId, local_date: day }, { onConflict: 'item_id,local_date', ignoreDuplicates: true })).error)
    },
    async uncheck(itemId, day) {
      check((await client.from('checkins').delete().eq('item_id', itemId).eq('local_date', day)).error)
    },
    async addUse({ itemId, day, trigger, note }) {
      const { data, error } = await client.from('urge_events').insert({ item_id: itemId, local_date: day, trigger_tag: trigger, note }).select('id').single()
      check(error)
      return data!.id
    },
    async removeUse(id) {
      check((await client.from('urge_events').delete().eq('id', id)).error)
    },
    async history(itemId) {
      const [item, checks, uses] = await Promise.all([
        client.from('items').select('created_at').eq('id', itemId).single(),
        all('checkins', 'local_date', ['local_date'], ['item_id', itemId]),
        all('urge_events', 'local_date, trigger_tag', ['occurred_at', 'id'], ['item_id', itemId]),
      ])
      check(item.error)
      return { createdAt: item.data!.created_at, checks: checks.map((r) => r.local_date), uses: uses.map((r) => ({ day: r.local_date, trigger: r.trigger_tag })) }
    },
    async exportAll() {
      const [itens, periodos, marcas, usos] = await Promise.all([
        all('items', `${ITEM}, created_at`, ['position', 'id']),
        all('essential_periods', PERIOD, ['valid_from', 'id']),
        all('checkins', 'item_id, local_date, created_at', ['local_date', 'item_id']),
        all('urge_events', 'id, item_id, local_date, occurred_at, trigger_tag, note', ['occurred_at', 'id']),
      ])
      return { itens, periodos, marcas, usos }
    },
    watch: realtime.watch,
  }
}
