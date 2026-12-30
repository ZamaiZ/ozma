import type { PoolClient } from 'pg'
import { afterAll, describe, expect, it } from 'vitest'
import { as, mkUser, pool, rejects, withCleanTx } from './helpers'

afterAll(() => pool.end())

const TABLES = ['meal_menus', 'meal_logs']
const MENU = `insert into public.meal_menus (version, menu) values (1, '{"week": []}')`
const LOG = `insert into public.meal_logs (local_date, slot, source, name, kcal, protein_g) values ('2026-12-28', 'lunch', 'menu', 'Pote', 366, 27)`
const row = (column: string, value: string) => {
  const values: Record<string, string> = { local_date: `'2026-12-28'`, slot: `'lunch'`, source: `'off'`, name: `'x'`, [column]: value }
  return `insert into public.meal_logs (${Object.keys(values).join(', ')}) values (${Object.values(values).join(', ')})`
}

const account = async (c: PoolClient, email: string) => {
  await as(c, 'postgres')
  await c.query('insert into public.allowed_emails (email) values ($1) on conflict do nothing', [email])
  return mkUser(c, email)
}
const fill = async (c: PoolClient) => {
  await c.query(MENU)
  await c.query(LOG)
}

describe('refeições', () => {
  it('anon não lê cardápio nem refeições', () =>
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
      expect((await c.query('update public.meal_menus set version = 2')).rowCount).toBe(0)
      expect((await c.query(`update public.meal_logs set name = 'y'`)).rowCount).toBe(0)
      for (const t of TABLES) expect((await c.query(`delete from public.${t}`)).rowCount, t).toBe(0)
      await rejects(c, '42501', `insert into public.meal_menus (owner_id, version, menu) values ($1, 1, '{}')`, [dono])
      await rejects(c, '42501', `insert into public.meal_logs (owner_id, local_date, slot, source, name) values ($1, '2026-12-28', 'dinner', 'off', 'x')`, [dono])
    }))

  it('um cardápio por conta e uma refeição por dia e horário', () =>
    withCleanTx(async (c) => {
      await as(c, 'authenticated', await account(c, 'dono@example.test'))
      await fill(c)
      await rejects(c, '23505', MENU)
      await rejects(c, '23505', LOG)
    }))

  it('valores fora da faixa são recusados', () =>
    withCleanTx(async (c) => {
      await as(c, 'authenticated', await account(c, 'dono@example.test'))
      const bad: [string, string][] = [
        ['slot', `'ceia'`],
        ['source', `'outra'`],
        ['name', `''`],
        ['name', `'${'x'.repeat(61)}'`],
        ['kcal', '5001'],
        ['kcal', '-1'],
        ['protein_g', '501'],
        ['carb_g', '1001'],
        ['fat_g', '501'],
      ]
      for (const [column, value] of bad) await rejects(c, '23514', row(column, value))
      await rejects(c, '23514', `insert into public.meal_menus (version, menu) values (0, '{}')`)
      await rejects(c, '23514', `insert into public.meal_menus (version, menu) values (1, '[]')`)
      await c.query(row('protein_g', '32.5'))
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
      expect(all).not.toMatch(/Pote|366|2026-12-2|week/)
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
