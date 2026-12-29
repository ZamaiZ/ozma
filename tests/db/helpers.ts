import pg from 'pg'
import { expect } from 'vitest'

/** Postgres do Supabase local (`pnpm exec supabase start`). */
export const pool = new pg.Pool({ connectionString: 'postgres://postgres:postgres@127.0.0.1:57322/postgres', max: 4 })

/** Roda `fn` numa transação que começa sem nenhuma conta e sempre é desfeita. */
export async function withCleanTx(fn: (c: pg.PoolClient) => Promise<void>): Promise<void> {
  const c = await pool.connect()
  try {
    await c.query('begin')
    await c.query('delete from auth.users')
    await c.query('delete from public.admins')
    await c.query('delete from public.allowed_emails')
    await fn(c)
  } finally {
    await c.query('rollback').catch(() => {})
    c.release()
  }
}

export async function mkUser(c: pg.PoolClient, email: string, { confirmed = true } = {}): Promise<string> {
  const { rows } = await c.query(
    `insert into auth.users (id, email, email_confirmed_at) values (gen_random_uuid(), $1, case when $2 then now() end) returning id`,
    [email, confirmed],
  )
  return rows[0].id
}

export async function confirmUser(c: pg.PoolClient, id: string): Promise<void> {
  await c.query('update auth.users set email_confirmed_at = now() where id = $1', [id])
}

/** Assume um papel do Supabase dentro da transação; `userId` é o `auth.uid()`. */
export async function as(c: pg.PoolClient, role: 'anon' | 'authenticated' | 'postgres', userId?: string): Promise<void> {
  await c.query('reset role')
  if (role === 'postgres') return
  await c.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ role, sub: userId })])
  await c.query(`set local role ${role}`)
}

/** Espera o erro do Postgres sem derrubar a transação do teste. */
export async function rejects(c: pg.PoolClient, code: string, sql: string, params: unknown[] = []): Promise<void> {
  await c.query('savepoint r')
  await expect(c.query(sql, params)).rejects.toMatchObject({ code })
  await c.query('rollback to savepoint r')
}
