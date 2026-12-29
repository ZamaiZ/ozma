import type { PoolClient } from 'pg'
import { afterAll, describe, expect, it } from 'vitest'
import { as, confirmUser, mkUser, pool, rejects, withCleanTx } from './helpers'

afterAll(() => pool.end())

const count = async (c: PoolClient, sql: string) => (await c.query(sql)).rowCount
const member = async (c: PoolClient) => (await c.query('select public.is_member() m')).rows[0].m
const allow = (c: PoolClient, email: string) => c.query('insert into public.allowed_emails (email) values ($1)', [email])

describe('primeira conta', () => {
  it('a primeira confirmada vira admin; a confirmada depois não entra', () =>
    withCleanTx(async (c) => {
      const a = await mkUser(c, 'a@example.test', { confirmed: false })
      const b = await mkUser(c, 'b@example.test', { confirmed: false })
      await confirmUser(c, b)
      await confirmUser(c, a)
      expect((await c.query('select user_id from public.admins')).rows).toEqual([{ user_id: b }])
      await as(c, 'authenticated', a)
      expect(await member(c)).toBe(false)
      await rejects(c, '42501', `insert into public.settings (name) values ('x')`)
    }))

  it('com admin, só cadastra e-mail da lista, sem diferenciar maiúsculas', () =>
    withCleanTx(async (c) => {
      expect((await c.query('select public.signup_open() o')).rows[0].o).toBe(true)
      await mkUser(c, 'dono@example.test')
      expect((await c.query('select public.signup_open() o')).rows[0].o).toBe(false)
      await rejects(c, 'P0001', `insert into auth.users (id, email) values (gen_random_uuid(), 'x@example.test')`)
      await allow(c, 'convidada@example.test')
      await mkUser(c, 'Convidada@Example.test')
    }))
})

describe('acesso', () => {
  it('anon não lê nada', () =>
    withCleanTx(async (c) => {
      await as(c, 'anon')
      for (const t of ['settings', 'admins', 'allowed_emails']) await rejects(c, '42501', `select * from public.${t}`)
    }))

  it('cada conta vê e grava só o próprio perfil, e perde o acesso ao sair da lista', () =>
    withCleanTx(async (c) => {
      const dono = await mkUser(c, 'dono@example.test')
      await allow(c, 'convidada@example.test')
      const g = await mkUser(c, 'convidada@example.test')
      await as(c, 'authenticated', dono)
      await c.query(`insert into public.settings (name) values ('D')`)
      await as(c, 'authenticated', g)
      expect(await count(c, 'select * from public.settings')).toBe(0)
      await rejects(c, '42501', `insert into public.settings (owner_id, name) values ($1, 'x')`, [dono])
      await c.query(`insert into public.settings (name) values ('G')`)
      await as(c, 'postgres')
      await c.query('delete from public.allowed_emails')
      await as(c, 'authenticated', g)
      expect(await count(c, 'select * from public.settings')).toBe(0)
    }))

  it('altura fora de 100 a 250 cm é recusada', () =>
    withCleanTx(async (c) => {
      await as(c, 'authenticated', await mkUser(c, 'dono@example.test'))
      await rejects(c, '23514', `insert into public.settings (height_cm) values (99)`)
    }))

  it('mudança no perfil avisa o canal privado do dono', () =>
    withCleanTx(async (c) => {
      const dono = await mkUser(c, 'dono@example.test')
      await as(c, 'authenticated', dono)
      await c.query(`insert into public.settings (name) values ('D')`)
      await as(c, 'postgres')
      expect(await count(c, `select * from realtime.messages where topic = 'user:${dono}' and private`)).toBe(1)
    }))

  it('o aviso em tempo real não carrega os dados do perfil, nem depois de apagar', () =>
    withCleanTx(async (c) => {
      const dono = await mkUser(c, 'dono@example.test')
      await as(c, 'authenticated', dono)
      await c.query(`insert into public.settings (name, birth_date, height_cm) values ('Nome-Guardado', '1990-03-10', 180)`)
      await c.query('select public.account_wipe()')
      await as(c, 'postgres')
      const { rows } = await c.query('select payload::text p from realtime.messages where topic = $1', [`user:${dono}`])
      expect(rows).toHaveLength(2)
      expect(rows.map((r) => r.p).join()).not.toMatch(/Nome-Guardado|1990-03-10|height_cm/)
    }))

  it('account_wipe apaga só o que é de quem chama', () =>
    withCleanTx(async (c) => {
      const dono = await mkUser(c, 'dono@example.test')
      await allow(c, 'convidada@example.test')
      const g = await mkUser(c, 'convidada@example.test')
      for (const id of [dono, g]) {
        await as(c, 'authenticated', id)
        await c.query(`insert into public.settings (name) values ('x')`)
      }
      await c.query('select public.account_wipe()')
      await as(c, 'postgres')
      expect((await c.query('select owner_id from public.settings')).rows).toEqual([{ owner_id: dono }])
    }))
})
