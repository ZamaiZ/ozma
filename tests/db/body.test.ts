import type { PoolClient } from 'pg'
import { afterAll, describe, expect, it } from 'vitest'
import { as, mkUser, pool, rejects, withCleanTx } from './helpers'

afterAll(() => pool.end())

const TABLES = ['water_logs', 'sleep_logs']
const WATER = `insert into public.water_logs (local_date, amount_ml, goal_ml) values ('2026-12-28', 1000, 4000)`
const NIGHT = 'insert into public.sleep_logs (slept_at, woke_at) values ($1, $2)'

const account = async (c: PoolClient, email: string) => {
  await as(c, 'postgres')
  await c.query('insert into public.allowed_emails (email) values ($1) on conflict do nothing', [email])
  return mkUser(c, email)
}
const fill = async (c: PoolClient) => {
  await c.query(WATER)
  await c.query(NIGHT, ['2026-12-28T00:00:00Z', '2026-12-28T08:00:00Z'])
}

describe('água e sono', () => {
  it('anon não lê água nem sono', () =>
    withCleanTx(async (c) => {
      await as(c, 'anon')
      for (const t of TABLES) await rejects(c, '42501', `select * from public.${t}`)
    }))

  it('outra conta não lê, muda nem apaga', () =>
    withCleanTx(async (c) => {
      const dono = await account(c, 'dono@example.test')
      const g = await account(c, 'convidada@example.test')
      await as(c, 'authenticated', dono)
      await fill(c)
      await as(c, 'authenticated', g)
      for (const t of TABLES) expect((await c.query(`select * from public.${t}`)).rowCount, t).toBe(0)
      expect((await c.query('update public.water_logs set amount_ml = 1')).rowCount).toBe(0)
      expect((await c.query('update public.sleep_logs set woke_at = null')).rowCount).toBe(0)
      for (const t of TABLES) expect((await c.query(`delete from public.${t}`)).rowCount, t).toBe(0)
      await rejects(c, '42501', `insert into public.water_logs (owner_id, local_date, amount_ml, goal_ml) values ($1, '2026-12-28', 100, 4000)`, [dono])
      await rejects(c, '42501', 'insert into public.sleep_logs (owner_id, slept_at) values ($1, now())', [dono])
    }))

  it('a data da noite é a de São Paulo ao acordar', () =>
    withCleanTx(async (c) => {
      await as(c, 'authenticated', await account(c, 'dono@example.test'))
      await c.query(NIGHT, ['2026-12-27T22:00:00Z', '2026-12-28T02:30:00Z'])
      expect((await c.query(`select to_char(night, 'YYYY-MM-DD') n from public.sleep_logs`)).rows[0].n).toBe('2026-12-27')
    }))

  it('uma noite por data e uma em aberto', () =>
    withCleanTx(async (c) => {
      await as(c, 'authenticated', await account(c, 'dono@example.test'))
      await c.query(NIGHT, ['2026-12-28T00:00:00Z', '2026-12-28T08:00:00Z'])
      await rejects(c, '23505', NIGHT, ['2026-12-28T09:00:00Z', '2026-12-28T10:00:00Z'])
      await c.query(NIGHT, ['2026-12-28T23:00:00Z', null])
      await rejects(c, '23505', NIGHT, ['2026-12-29T00:00:00Z', null])
    }))

  it('duração de 1 minuto a 18 horas', () =>
    withCleanTx(async (c) => {
      await as(c, 'authenticated', await account(c, 'dono@example.test'))
      await rejects(c, '23514', NIGHT, ['2026-12-28T00:00:00Z', '2026-12-28T00:00:30Z'])
      await rejects(c, '23514', NIGHT, ['2026-12-27T12:00:00Z', '2026-12-28T06:01:00Z'])
      await c.query(NIGHT, ['2026-12-28T00:00:00Z', '2026-12-28T00:01:00Z'])
      await c.query(NIGHT, ['2026-12-28T12:00:00Z', '2026-12-29T06:00:00Z'])
    }))

  it('valores fora da faixa são recusados', () =>
    withCleanTx(async (c) => {
      await as(c, 'authenticated', await account(c, 'dono@example.test'))
      for (const ml of [0, 5001]) await rejects(c, '23514', `insert into public.water_logs (local_date, amount_ml, goal_ml) values ('2026-12-28', ${ml}, 4000)`)
      await rejects(c, '23514', 'insert into public.settings (water_goal_ml) values (100)')
    }))

  it('o aviso em tempo real não leva valores', () =>
    withCleanTx(async (c) => {
      const dono = await account(c, 'dono@example.test')
      await as(c, 'authenticated', dono)
      await fill(c)
      await as(c, 'postgres')
      const { rows } = await c.query('select payload::text p from realtime.messages where topic = $1', [`user:${dono}`])
      const all = rows.map((r) => r.p).join()
      for (const t of TABLES) expect(all).toContain(t)
      expect(all).not.toMatch(/1000|2026-12-2/)
    }))

  it('account_wipe apaga só o de quem chama', () =>
    withCleanTx(async (c) => {
      const dono = await account(c, 'dono@example.test')
      const g = await account(c, 'convidada@example.test')
      for (const id of [dono, g]) {
        await as(c, 'authenticated', id)
        await fill(c)
      }
      await c.query('select public.account_wipe()')
      await as(c, 'postgres')
      for (const t of TABLES) {
        const { rows } = await c.query(`select distinct owner_id from public.${t}`)
        expect(rows, t).toEqual([{ owner_id: dono }])
      }
    }))
})
