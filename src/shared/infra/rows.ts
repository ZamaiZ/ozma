import type { SupabaseClient } from '@supabase/supabase-js'

/** O máximo que o PostgREST devolve por pedido. */
const PAGE = 1000

/** Todas as linhas, em páginas: a exportação passa do máximo por pedido em poucos meses. */
export async function allRows(client: SupabaseClient, table: string, columns: string, order: string[], only?: [column: string, value: string]): Promise<Record<string, any>[]> {
  const rows: Record<string, any>[] = []
  for (;;) {
    let query = client.from(table).select(columns)
    if (only) query = query.eq(...only)
    for (const column of order) query = query.order(column)
    const { data, error } = await query.range(rows.length, rows.length + PAGE - 1)
    if (error) throw error
    rows.push(...(data as unknown as Record<string, any>[]))
    if (data!.length < PAGE) return rows
  }
}

/** O dono de quem está logado: `upsert` em `settings` precisa dele. */
export async function userId(client: SupabaseClient): Promise<string> {
  const id = (await client.auth.getSession()).data.session?.user.id
  if (!id) throw new Error('sem sessão')
  return id
}
