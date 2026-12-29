import type { PoolClient } from 'pg'
import { afterAll, describe, expect, it } from 'vitest'
import { as, mkUser, pool, rejects, withCleanTx } from './helpers'

afterAll(() => pool.end())

const TABLES = ['items', 'essential_periods', 'checkins', 'urge_events']
const DAY = '2026-12-28'

const account = async (c: PoolClient, email: string) => {
  await as(c, 'postgres')
  await c.query('insert into public.allowed_emails (email) values ($1) on conflict do nothing', [email])
  return mkUser(c, email)
}
const habit = async (c: PoolClient, title = 'Item') =>
  (await c.query(`insert into public.items (kind, title, block) values ('do', $1, 'morning') returning id`, [title])).rows[0].id as string
const vice = async (c: PoolClient, title = 'Real', nickname = 'Apelido') =>
  (await c.query(`insert into public.items (kind, title, nickname) values ('reduce', $1, $2) returning id`, [title, nickname])).rows[0].id as string
const OPEN = 'insert into public.essential_periods (item_id, valid_from, valid_until) values ($1, $2, $3)'
const fill = async (c: PoolClient, id: string) => {
  await c.query(OPEN, [id, DAY, null])
  await c.query('insert into public.checkins (item_id, local_date) values ($1, $2)', [id, DAY])
  await c.query(`insert into public.urge_events (item_id, local_date, trigger_tag) values ($1, $2, 'boredom')`, [await vice(c), DAY])
}

describe('hábitos', () => {
  it('anon não lê as tabelas de hábitos', () =>
    withCleanTx(async (c) => {
      await as(c, 'anon')
      for (const t of TABLES) await rejects(c, '42501', `select * from public.${t}`)
    }))

  it('outra conta não lê nem grava item alheio', () =>
    withCleanTx(async (c) => {
      const dono = await account(c, 'dono@example.test')
      const g = await account(c, 'convidada@example.test')
      await as(c, 'authenticated', dono)
      const id = await habit(c)
      await fill(c, id)
      await as(c, 'authenticated', g)
      for (const t of TABLES) expect((await c.query(`select * from public.${t}`)).rowCount, t).toBe(0)
      expect((await c.query(`update public.items set title = 'x'`)).rowCount).toBe(0)
      expect((await c.query('delete from public.checkins')).rowCount).toBe(0)
      // outro dia: no mesmo, a chave (item, dia) recusaria antes da chave estrangeira
      await rejects(c, '23503', 'insert into public.checkins (item_id, local_date) values ($1, $2)', [id, '2026-12-26'])
      await rejects(c, '23503', `insert into public.urge_events (item_id, local_date, trigger_tag) values ($1, $2, 'other')`, [id, DAY])
      await rejects(c, '42501', 'insert into public.checkins (owner_id, item_id, local_date) values ($1, $2, $3)', [dono, id, '2026-12-27'])
    }))

  it('quarto essencial é recusado, inclusive contando período já fechado', () =>
    withCleanTx(async (c) => {
      await as(c, 'authenticated', await account(c, 'dono@example.test'))
      const ids = []
      for (let i = 0; i < 4; i++) ids.push(await habit(c, `Item ${i}`))
      for (const id of ids.slice(0, 3)) await c.query(OPEN, [id, DAY, null])
      await rejects(c, 'P0001', OPEN, [ids[3], DAY, null])
      // fechado daqui a três dias: nesses dias ainda ocupa a vaga
      await c.query('update public.essential_periods set valid_until = $1 where item_id = $2', ['2026-12-31', ids[0]])
      await rejects(c, 'P0001', OPEN, [ids[3], '2026-12-30', null])
      await c.query(OPEN, [ids[3], '2026-12-31', null])
      await rejects(c, 'P0001', 'update public.essential_periods set valid_until = null where item_id = $1', [ids[0]])
    }))

  it('a dona apaga um item criado pela metade', () =>
    withCleanTx(async (c) => {
      await as(c, 'authenticated', await account(c, 'dono@example.test'))
      const id = await habit(c)
      expect((await c.query('delete from public.items where id = $1', [id])).rowCount).toBe(1)
    }))

  it('item a reduzir não vira essencial', () =>
    withCleanTx(async (c) => {
      await as(c, 'authenticated', await account(c, 'dono@example.test'))
      const id = await vice(c)
      await rejects(c, 'P0001', OPEN, [id, DAY, null])
      await rejects(c, 'P0001', `update public.items set kind = 'do', nickname = null, block = 'night' where id = $1`, [id])
      await rejects(c, '23514', `insert into public.items (kind, title) values ('reduce', 'sem apelido')`)
      await rejects(c, '23514', `insert into public.items (kind, title) values ('do', 'sem período')`)
      await rejects(c, '23514', `insert into public.items (kind, title, nickname, block) values ('reduce', 'x', 'y', 'night')`)
    }))

  it('marcar duas vezes o mesmo dia com on conflict do nothing deixa uma linha', () =>
    withCleanTx(async (c) => {
      await as(c, 'authenticated', await account(c, 'dono@example.test'))
      const id = await habit(c)
      for (let i = 0; i < 2; i++) await c.query('insert into public.checkins (item_id, local_date) values ($1, $2) on conflict (item_id, local_date) do nothing', [id, DAY])
      expect((await c.query('select * from public.checkins')).rowCount).toBe(1)
    }))

  it('o aviso em tempo real não leva nome nem apelido', () =>
    withCleanTx(async (c) => {
      const dono = await account(c, 'dono@example.test')
      await as(c, 'authenticated', dono)
      const id = await habit(c, 'Nome-Do-Habito')
      await fill(c, id)
      await c.query(`update public.items set title = 'Nome-Real', nickname = 'Apelido-Secreto' where kind = 'reduce'`)
      await c.query(`update public.urge_events set note = 'Nota-Guardada'`)
      await c.query('delete from public.items')
      await as(c, 'postgres')
      const { rows } = await c.query('select payload::text p from realtime.messages where topic = $1', [`user:${dono}`])
      expect(rows.length).toBeGreaterThanOrEqual(4)
      const all = rows.map((r) => r.p).join()
      for (const t of TABLES) expect(all).toContain(t)
      expect(all).not.toMatch(/Nome-Do-Habito|Nome-Real|Apelido-Secreto|Nota-Guardada/)
    }))

  it('account_wipe apaga só os hábitos de quem chama', () =>
    withCleanTx(async (c) => {
      const dono = await account(c, 'dono@example.test')
      const g = await account(c, 'convidada@example.test')
      for (const id of [dono, g]) {
        await as(c, 'authenticated', id)
        await fill(c, await habit(c))
        await c.query(`insert into public.urge_events (local_date, trigger_tag) values ($1, 'other')`, [DAY])
      }
      await c.query('select public.account_wipe()')
      await as(c, 'postgres')
      for (const t of TABLES) {
        const { rows } = await c.query(`select distinct owner_id from public.${t}`)
        expect(rows, t).toEqual([{ owner_id: dono }])
      }
    }))
})
