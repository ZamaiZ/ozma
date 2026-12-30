// @vitest-environment node
import type { SupabaseClient } from '@supabase/supabase-js'
import { beforeEach, expect, it, vi } from 'vitest'
import { supabaseCatalogRepository, toExercise } from '../../src/features/catalog/infrastructure/supabaseCatalogRepository'
import { draft } from './catalogFakes'

const uploads: { file: Blob; options: any }[] = []
vi.mock('tus-js-client', () => ({
  Upload: class {
    constructor(
      public file: Blob,
      public options: any,
    ) {
      uploads.push({ file, options })
    }
    start() {
      if (this.options.metadata.objectName.includes('falha')) return this.options.onError(new Error('sem rede'))
      this.options.onProgress(2, 4)
      this.options.onSuccess()
    }
  },
}))
beforeEach(() => void (uploads.length = 0))

const row = {
  id: 'e1',
  name: 'Supino reto',
  measure: 'reps',
  active: true,
  revision: 3,
  created_at: '2026-12-29T12:00:00Z',
  exercise_muscles: [
    { muscle: 'triceps_longa', role: 'auxiliar' },
    { muscle: 'peito_esternal', role: 'principal' },
  ],
  catalog_media: { kind: 'image', path: 'exercises/e1/a.jpg', thumb_path: 'exercises/e1/a-thumb.webp', mime: 'image/jpeg', bytes: 10 },
}

const client = (over: Record<string, unknown>) => over as unknown as SupabaseClient
const repo = (over: Record<string, unknown>) => supabaseCatalogRepository(client(over), 'https://projeto.test')
const failing = (error: object) => repo({ rpc: async () => ({ data: null, error }) })

it('linha vira exercício, com o principal na frente', () => {
  expect(toExercise(row)).toEqual({
    id: 'e1',
    name: 'Supino reto',
    measure: 'reps',
    active: true,
    revision: 3,
    createdAt: '2026-12-29T12:00:00Z',
    muscles: [
      { muscle: 'peito_esternal', role: 'principal' },
      { muscle: 'triceps_longa', role: 'auxiliar' },
    ],
    media: { kind: 'image', path: 'exercises/e1/a.jpg', thumbPath: 'exercises/e1/a-thumb.webp', mime: 'image/jpeg', bytes: 10 },
  })
  expect(toExercise({ ...row, catalog_media: [row.catalog_media] }).media?.path).toBe('exercises/e1/a.jpg')
  expect(toExercise({ ...row, catalog_media: [] }).media).toBeNull()
  expect(toExercise({ ...row, catalog_media: null }).media).toBeNull()
})

it('erros viram mensagem', async () => {
  await expect(failing({ message: 'catalog_stale' }).save([draft()])).rejects.toThrow('Alguém alterou este exercício. Reabra e tente de novo.')
  await expect(failing({ message: 'catalog_principal' }).save([draft()])).rejects.toThrow('Escolha ao menos um músculo principal.')
  await expect(failing({ message: 'catalog_batch' }).save([draft()])).rejects.toThrow('São no máximo 25 por vez.')
  await expect(failing({ message: 'duplicate key', code: '23505' }).save([draft()])).rejects.toThrow('Já existe um exercício com esse nome.')
  await expect(failing({ message: 'violates foreign key', code: '23503' }).remove('e1', 1)).rejects.toThrow('Este exercício está em uso. Desative em vez de excluir.')
  await expect(failing({ message: 'outra coisa', code: 'XX000' }).save([draft()])).rejects.toMatchObject({ code: 'XX000' })
})

it('grava e exclui pelas funções do banco', async () => {
  const rpc = vi.fn(async (name: string) => ({ data: name === 'catalog_orphans' ? ['exercises/x/1.jpg'] : null, error: null }))
  const made = repo({ rpc })
  await made.save([draft()])
  await made.remove('e1', 2)
  expect(await made.orphans()).toEqual(['exercises/x/1.jpg'])
  expect(rpc.mock.calls).toEqual([
    ['catalog_save', { items: [draft()] }],
    ['catalog_delete', { exercise: 'e1', expected: 2 }],
    ['catalog_orphans'],
  ])
})

it('envia em pedaços, com a sessão de quem está logado', async () => {
  const made = repo({ auth: { getSession: async () => ({ data: { session: { access_token: 'tok' } } }) } })
  const file = new Blob(['abcd'], { type: 'image/webp' })
  const seen: number[] = []
  await made.upload('exercises/e1/a.webp', file, (ratio) => seen.push(ratio))
  expect(seen).toEqual([0.5])
  expect(uploads[0].options).toMatchObject({
    endpoint: 'https://projeto.test/storage/v1/upload/resumable',
    chunkSize: 6 * 1024 * 1024,
    removeFingerprintOnSuccess: true,
    // a nova tentativa usa o mesmo caminho: grava por cima do que ficou pela metade
    headers: { Authorization: 'Bearer tok', 'x-upsert': 'true' },
    metadata: { bucketName: 'catalog', objectName: 'exercises/e1/a.webp', contentType: 'image/webp' },
  })
  await expect(made.upload('exercises/e1/falha.webp', file)).rejects.toThrow('sem rede')
})

it('dá endereços por uma hora e apaga arquivos', async () => {
  const createSignedUrls = vi.fn(async () => ({ data: [{ path: 'a.jpg', signedUrl: 'https://s/a' }, { path: 'b.jpg', signedUrl: '', error: 'não existe' }], error: null }))
  const remove = vi.fn(async () => ({ data: [], error: null }))
  const from = vi.fn(() => ({ createSignedUrls, remove }))
  const made = repo({ storage: { from } })
  expect(await made.urls(['a.jpg', 'b.jpg'])).toEqual({ 'a.jpg': 'https://s/a' })
  await made.removeFiles(['c.jpg'])
  expect(from).toHaveBeenCalledWith('catalog')
  expect(createSignedUrls).toHaveBeenCalledWith(['a.jpg', 'b.jpg'], 3600)
  expect(remove).toHaveBeenCalledWith(['c.jpg'])
})
