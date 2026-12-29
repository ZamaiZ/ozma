import type { SupabaseClient } from '@supabase/supabase-js'
import { expect, it } from 'vitest'
import { allRows, userId } from '../../src/shared/infra/rows'

/** Só o que `allRows` usa de uma consulta. */
function paged(pages: number[]) {
  const ranges: [number, number][] = []
  const orders: string[] = []
  const query = {
    select: () => query,
    eq: () => query,
    order: (column: string) => (orders.push(column), query),
    range: async (from: number, to: number) => {
      ranges.push([from, to])
      return { data: Array.from({ length: pages.shift() ?? 0 }, () => ({})), error: null }
    },
  }
  return { client: { from: () => query } as unknown as SupabaseClient, ranges, orders }
}

it('pede em páginas até vir uma incompleta', async () => {
  const { client, ranges, orders } = paged([1000, 1])
  expect(await allRows(client, 'items', 'id', ['position', 'id'])).toHaveLength(1001)
  expect(ranges).toEqual([
    [0, 999],
    [1000, 1999],
  ])
  expect(orders.slice(0, 2)).toEqual(['position', 'id'])
})

it('sem sessão não há dono', async () => {
  const client = { auth: { getSession: async () => ({ data: { session: null } }) } } as unknown as SupabaseClient
  await expect(userId(client)).rejects.toThrow('sem sessão')
})
