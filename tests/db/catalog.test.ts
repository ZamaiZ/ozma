/**
 * Catálogo de exercícios. Os nomes começam por `Teste`: o banco local pode ter a biblioteca e dados de uso.
 */
import { randomUUID } from 'node:crypto'
import type { PoolClient } from 'pg'
import { afterAll, describe, expect, it } from 'vitest'
import { MUSCLE_IDS } from '../../src/shared/lib/muscles'
import { LIBRARY } from '../../tools/library/exercises'
import { librarySql } from '../../tools/library/sql'
import { as, mkUser, pool, rejects, withCleanTx } from './helpers'

afterAll(() => pool.end())

const TABLES = ['exercises', 'exercise_muscles', 'catalog_media', 'catalog_history']

type Item = {
  id: string
  name: string
  measure: string
  active: boolean
  revision: number | null
  muscles: { muscle: string; role: string }[]
  media: Record<string, unknown> | null
}

const item = (name: string, over: Partial<Item> = {}): Item => ({
  id: randomUUID(),
  name,
  measure: 'reps',
  active: true,
  revision: null,
  muscles: [{ muscle: 'peito_esternal', role: 'principal' }],
  media: null,
  ...over,
})

const image = (name: string, bytes = 1000) => ({ kind: 'image', path: `teste/${name}.jpg`, thumbPath: `teste/${name}-thumb.webp`, mime: 'image/jpeg', bytes })

const SAVE = 'select public.catalog_save($1::jsonb)'
const save = (c: PoolClient, ...items: Item[]) => c.query(SAVE, [JSON.stringify(items)])

/** Erro com mensagem própria, sem derrubar a transação do teste. */
async function fails(c: PoolClient, message: string, sql: string, params: unknown[] = []) {
  await c.query('savepoint f')
  await expect(c.query(sql, params)).rejects.toMatchObject({ message })
  await c.query('rollback to savepoint f')
}
const refused = (c: PoolClient, message: string, ...items: Item[]) => fails(c, message, SAVE, [JSON.stringify(items)])
const code = (c: PoolClient, sqlstate: string, ...items: Item[]) => rejects(c, sqlstate, SAVE, [JSON.stringify(items)])

/** A primeira conta criada é a administradora; devolve o id dela já assumida. */
async function admin(c: PoolClient): Promise<string> {
  await as(c, 'postgres')
  const id = await mkUser(c, 'dona@example.test')
  await as(c, 'authenticated', id)
  return id
}
async function member(c: PoolClient): Promise<string> {
  await as(c, 'postgres')
  await c.query(`insert into public.allowed_emails (email) values ('convidada@example.test')`)
  const id = await mkUser(c, 'convidada@example.test')
  await as(c, 'authenticated', id)
  return id
}

const names = async (c: PoolClient) => (await c.query(`select name from public.exercises where name like 'Teste%' order by name`)).rows.map((r) => r.name)
const history = async (c: PoolClient, id: string) => (await c.query('select action, before, after, changed_by from public.catalog_history where exercise_id = $1 order by id', [id])).rows

describe('catálogo: quem vê', () => {
  it('anon não lê o catálogo', () =>
    withCleanTx(async (c) => {
      await as(c, 'anon')
      for (const t of TABLES) await rejects(c, '42501', `select * from public.${t}`)
    }))

  it('membro lê só o ativo', () =>
    withCleanTx(async (c) => {
      const dona = await admin(c)
      await save(c, item('Teste ativo', { media: image('ativo') }), item('Teste inativo', { active: false, media: image('inativo') }))
      await member(c)
      expect(await names(c)).toEqual(['Teste ativo'])
      const paths = await c.query(`select path from public.catalog_media where path like 'teste/%'`)
      expect(paths.rows.map((r) => r.path)).toEqual(['teste/ativo.jpg'])
      const muscles = await c.query(`select m.muscle from public.exercise_muscles m join public.exercises e on e.id = m.exercise_id where e.name like 'Teste%'`)
      expect(muscles.rowCount).toBe(1)
      expect((await c.query('select * from public.catalog_history')).rowCount).toBe(0)
      await as(c, 'authenticated', dona)
      expect(await names(c)).toEqual(['Teste ativo', 'Teste inativo'])
    }))

  it('membro não escreve', () =>
    withCleanTx(async (c) => {
      await admin(c)
      expect((await c.query('select public.is_admin() a')).rows[0].a).toBe(true)
      const saved = item('Teste do admin')
      await save(c, saved)
      await member(c)
      expect((await c.query('select public.is_admin() a')).rows[0].a).toBe(false)
      await code(c, '42501', item('Teste da convidada'))
      await rejects(c, '42501', 'select public.catalog_delete($1, 1)', [saved.id])
      await rejects(c, '42501', 'select public.catalog_orphans()')
      await rejects(c, '42501', `insert into public.exercises (name, measure) values ('Teste direto', 'reps')`)
      await rejects(c, '42501', `update public.exercises set name = 'Teste trocado'`)
      await rejects(c, '42501', 'delete from public.exercises')
      await rejects(c, '42501', `insert into public.exercise_muscles (exercise_id, muscle, role) values ($1, 'latissimo', 'principal')`, [saved.id])
    }))
})

describe('catálogo: salvar e excluir', () => {
  it('salvar cria, atualiza e guarda o histórico', () =>
    withCleanTx(async (c) => {
      const dona = await admin(c)
      const first = item('Teste supino', { muscles: [{ muscle: 'braquial', role: 'auxiliar' }, { muscle: 'peito_esternal', role: 'principal' }] })
      await save(c, first)
      expect((await c.query('select revision from public.exercises where id = $1', [first.id])).rows[0].revision).toBe(1)
      await save(c, { ...first, name: 'Teste supino reto', revision: 1, media: image('supino') })
      expect((await c.query('select revision from public.exercises where id = $1', [first.id])).rows[0].revision).toBe(2)

      const log = await history(c, first.id)
      expect(log.map((h) => h.action)).toEqual(['create', 'update'])
      expect(log[0].before).toBeNull()
      expect(log[0].changed_by).toBe(dona)
      expect(log[0].after).toEqual({ ...first, revision: 1, muscles: [{ muscle: 'peito_esternal', role: 'principal' }, { muscle: 'braquial', role: 'auxiliar' }] })
      expect(log[1].before.name).toBe('Teste supino')
      expect(log[1].after).toMatchObject({ name: 'Teste supino reto', revision: 2, media: image('supino') })
    }))

  it('revisão velha não sobrescreve', () =>
    withCleanTx(async (c) => {
      await admin(c)
      const first = item('Teste remada')
      await save(c, first)
      await save(c, { ...first, name: 'Teste remada curvada', revision: 1 })
      await refused(c, 'catalog_stale', { ...first, name: 'Teste remada antiga', revision: 1 })
      await refused(c, 'catalog_stale', first) // criar de novo com o mesmo id
      await fails(c, 'catalog_stale', 'select public.catalog_delete($1, 1)', [first.id])
      expect(await names(c)).toEqual(['Teste remada curvada'])
    }))

  it('excluído não é recriado', () =>
    withCleanTx(async (c) => {
      await admin(c)
      const first = item('Teste rosca', { media: image('rosca') })
      await save(c, first)
      await c.query('select public.catalog_delete($1, 1)', [first.id])
      await refused(c, 'catalog_stale', { ...first, revision: 1 })
      expect(await names(c)).toEqual([])
      expect((await c.query('select * from public.catalog_media where exercise_id = $1', [first.id])).rowCount).toBe(0)
      const log = await history(c, first.id)
      expect(log.map((h) => h.action)).toEqual(['create', 'delete'])
      expect(log[1].before.name).toBe('Teste rosca')
      expect(log[1].after).toBeNull()
    }))

  it('carga e repetições exige principal', () =>
    withCleanTx(async (c) => {
      await admin(c)
      await refused(c, 'catalog_principal', item('Teste só auxiliar', { muscles: [{ muscle: 'braquial', role: 'auxiliar' }] }))
      await refused(c, 'catalog_principal', item('Teste sem músculo', { muscles: [] }))
      await save(c, item('Teste esteira', { measure: 'time', muscles: [] }))
      expect(await names(c)).toEqual(['Teste esteira'])
    }))

  it('músculo de fora e medida estranha são recusados', () =>
    withCleanTx(async (c) => {
      await admin(c)
      await code(c, '23514', item('Teste coração', { muscles: [{ muscle: 'coracao', role: 'principal' }] }))
      await code(c, '23514', item('Teste papel', { muscles: [{ muscle: 'braquial', role: 'outro' }] }))
      await code(c, '23514', item('Teste medida', { measure: 'peso' }))
    }))

  it('os 42 músculos da lista são aceitos', () =>
    withCleanTx(async (c) => {
      await admin(c)
      const all = item('Teste corpo todo', { muscles: MUSCLE_IDS.map((muscle) => ({ muscle, role: 'principal' })) })
      await save(c, all)
      expect((await c.query('select * from public.exercise_muscles where exercise_id = $1', [all.id])).rowCount).toBe(42)
    }))

  it('nome repetido é recusado, mesmo com outra caixa, acento ou espaços', () =>
    withCleanTx(async (c) => {
      await admin(c)
      await save(c, item('Teste Rosca Direta'))
      for (const name of ['teste rosca direta', 'Teste Rósca Direta', 'Teste  Rosca   Direta']) await code(c, '23505', item(name))
      await code(c, '23514', item(' Teste com espaço na ponta'))
      await code(c, '23514', item(''))
      await code(c, '23514', item(`Teste ${'x'.repeat(80)}`))
    }))

  it('lote é tudo ou nada, e vai até 25', () =>
    withCleanTx(async (c) => {
      await admin(c)
      await refused(c, 'catalog_principal', item('Teste um'), item('Teste dois', { muscles: [] }))
      expect(await names(c)).toEqual([])
      await refused(c, 'catalog_batch', ...Array.from({ length: 26 }, (_, i) => item(`Teste lote ${i}`)))
      await refused(c, 'catalog_batch')
      await save(c, ...Array.from({ length: 25 }, (_, i) => item(`Teste lote ${i}`)))
      expect(await names(c)).toHaveLength(25)
    }))

  it('mídia acima do limite é recusada', () =>
    withCleanTx(async (c) => {
      await admin(c)
      await code(c, '23514', item('Teste imagem grande', { media: image('grande', 10_485_761) }))
      const video = { kind: 'video', path: 'teste/v.mp4', thumbPath: 'teste/v-thumb.webp', mime: 'video/mp4', bytes: 52_428_801 }
      await code(c, '23514', item('Teste vídeo grande', { media: video }))
      await code(c, '23514', item('Teste tipo', { media: { ...image('tipo'), mime: 'image/heic' } }))
      await save(c, item('Teste vídeo no limite', { media: { ...video, bytes: 52_428_800 } }))
    }))
})

describe('catálogo: arquivos e aviso', () => {
  const put = (c: PoolClient, name: string) => c.query(`insert into storage.objects (bucket_id, name) values ('catalog', $1)`, [name])

  it('o bucket é privado e só o admin grava', () =>
    withCleanTx(async (c) => {
      const bucket = (await c.query(`select public, file_size_limit, allowed_mime_types from storage.buckets where id = 'catalog'`)).rows[0]
      expect(bucket.public).toBe(false)
      expect(Number(bucket.file_size_limit)).toBe(52_428_800)
      expect(bucket.allowed_mime_types).toEqual(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/webm'])
      await admin(c)
      await put(c, 'teste/do-admin.jpg')
      await member(c)
      await rejects(c, '42501', `insert into storage.objects (bucket_id, name) values ('catalog', 'teste/da-convidada.jpg')`)
    }))

  it('membro só enxerga arquivo de exercício ativo', () =>
    withCleanTx(async (c) => {
      const dona = await admin(c)
      await save(c, item('Teste com foto', { media: image('foto') }), item('Teste desativado', { active: false, media: image('oculta') }))
      for (const name of ['teste/foto.jpg', 'teste/foto-thumb.webp', 'teste/oculta.jpg', 'teste/solta.jpg']) await put(c, name)
      const visible = async () => (await c.query(`select name from storage.objects where bucket_id = 'catalog' and name like 'teste/%' order by name`)).rows.map((r) => r.name)
      expect(await visible()).toHaveLength(4)
      await member(c)
      expect(await visible()).toEqual(['teste/foto-thumb.webp', 'teste/foto.jpg'])
      await as(c, 'authenticated', dona)
      expect(await visible()).toHaveLength(4)
    }))

  it('órfãos são os sem registro há mais de um dia', () =>
    withCleanTx(async (c) => {
      const dona = await admin(c)
      await save(c, item('Teste referenciado', { media: image('referenciada') }))
      await as(c, 'postgres')
      const old = `insert into storage.objects (bucket_id, name, created_at) values ('catalog', $1, now() - interval '2 days')`
      for (const name of ['teste/velha.jpg', 'teste/referenciada.jpg', 'teste/referenciada-thumb.webp']) await c.query(old, [name])
      await put(c, 'teste/recente.jpg')
      await as(c, 'authenticated', dona)
      const orphans = (await c.query('select public.catalog_orphans() o')).rows.map((r) => r.o).filter((o) => o.startsWith('teste/'))
      expect(orphans).toEqual(['teste/velha.jpg'])
    }))

  it('o aviso não leva dados, e só membro recebe', () =>
    withCleanTx(async (c) => {
      await admin(c)
      const first = item('Teste segredo')
      await save(c, first)
      await c.query('select public.catalog_delete($1, 1)', [first.id])
      await as(c, 'postgres')
      const { rows } = await c.query(`select payload::text p, private from realtime.messages where topic = 'catalog'`)
      expect(rows).toHaveLength(2)
      expect(rows.every((r) => r.private)).toBe(true)
      expect(rows.map((r) => r.p).join()).not.toMatch(/segredo|peito_esternal/)
      const policy = await c.query(`select qual from pg_policies where schemaname = 'realtime' and policyname = 'catalog_receives'`)
      expect(policy.rows[0].qual).toContain('is_member')
    }))
})

it('o SQL da biblioteca põe tudo com os músculos, respeita o que já existe e pode rodar de novo', async () =>
  withCleanTx(async (c) => {
    await c.query('delete from public.exercises')
    // alguém já cadastrou este, com outra caixa: fica como está, sem ganhar os músculos da biblioteca
    await c.query(`insert into public.exercises (name, measure) values ('supino  reto com BARRA', 'reps')`)
    const sql = librarySql(LIBRARY)
    await c.query(sql)
    await c.query(sql)

    const { rows } = await c.query(
      `select e.name, e.measure, coalesce(array_agg(m.muscle || ':' || m.role order by m.muscle) filter (where m.muscle is not null), '{}') as muscles
       from public.exercises e left join public.exercise_muscles m on m.exercise_id = e.id group by e.id`,
    )
    const stored = new Map(rows.map((r) => [r.name, r]))
    expect(rows).toHaveLength(LIBRARY.length)
    expect(stored.get('supino  reto com BARRA').muscles).toEqual([])
    for (const e of LIBRARY.slice(1)) {
      const links = [...e.primary.map((m) => `${m}:principal`), ...(e.secondary ?? []).map((m) => `${m}:auxiliar`)]
      expect(stored.get(e.name), e.name).toMatchObject({ measure: e.measure ?? 'reps' })
      expect([...stored.get(e.name).muscles].sort(), e.name).toEqual(links.sort())
    }
  }))

it('todo exercício da biblioteca está no catálogo', async () => {
  const { rows } = await pool.query('select public.catalog_name_key(name) as key from public.exercises')
  const stored = new Set(rows.map((r) => r.key))
  const keys = await pool.query('select public.catalog_name_key(n) as key from unnest($1::text[]) n', [LIBRARY.map((e) => e.name)])
  expect(keys.rows.filter((r) => !stored.has(r.key))).toEqual([])
})
