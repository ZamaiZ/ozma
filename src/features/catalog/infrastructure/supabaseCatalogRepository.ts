import type { SupabaseClient } from '@supabase/supabase-js'
import { MUSCLE_IDS, type MuscleLink } from '../../../shared/lib/muscles'
import { allRows } from '../../../shared/infra/rows'
import { catalogChannel } from '../../../shared/infra/userChannel'
import { CatalogError, type CatalogRepository } from '../application/ports'
import { DUPLICATE, NEEDS_PRINCIPAL, TOO_MANY, type Exercise, type HistoryEntry } from '../domain/exercise'

const BUCKET = 'catalog'
const COLUMNS = 'id, name, measure, active, revision, created_at, exercise_muscles(muscle, role), catalog_media(kind, path, thumb_path, mime, bytes)'

/** Principais primeiro e, dentro de cada papel, na ordem da lista de músculos. */
const byRole = (a: MuscleLink, b: MuscleLink) =>
  Number(b.role === 'principal') - Number(a.role === 'principal') || MUSCLE_IDS.indexOf(a.muscle) - MUSCLE_IDS.indexOf(b.muscle)

export function toExercise(row: Record<string, any>): Exercise {
  // um para um: o PostgREST devolve objeto, mas uma lista também é aceita
  const media = Array.isArray(row.catalog_media) ? row.catalog_media[0] : row.catalog_media
  return {
    id: row.id,
    name: row.name,
    measure: row.measure,
    active: row.active,
    revision: row.revision,
    createdAt: row.created_at,
    muscles: (row.exercise_muscles ?? []).map((m: MuscleLink) => ({ muscle: m.muscle, role: m.role })).sort(byRole),
    media: media ? { kind: media.kind, path: media.path, thumbPath: media.thumb_path, mime: media.mime, bytes: Number(media.bytes) } : null,
  }
}

function fail(error: { message?: string; code?: string }): never {
  const message = error.message ?? ''
  if (message.includes('catalog_stale')) throw new CatalogError('Alguém alterou este exercício. Reabra e tente de novo.')
  if (message.includes('catalog_principal')) throw new CatalogError(NEEDS_PRINCIPAL)
  if (message.includes('catalog_batch')) throw new CatalogError(TOO_MANY)
  if (error.code === '23505') throw new CatalogError(DUPLICATE)
  if (error.code === '23503') throw new CatalogError('Este exercício está em uso. Desative em vez de excluir.')
  throw error
}

export function supabaseCatalogRepository(client: SupabaseClient, url: string): CatalogRepository {
  const bucket = () => client.storage.from(BUCKET)

  return {
    list: async () => (await allRows(client, 'exercises', COLUMNS, ['name', 'id'])).map(toExercise),

    async save(drafts) {
      const { error } = await client.rpc('catalog_save', { items: drafts })
      if (error) fail(error)
    },

    async remove(id, revision) {
      const { error } = await client.rpc('catalog_delete', { exercise: id, expected: revision })
      if (error) fail(error)
    },

    async history(id) {
      const { data, error } = await client.from('catalog_history').select('changed_at, action, before, after').eq('exercise_id', id).order('id', { ascending: false }).limit(50)
      if (error) fail(error)
      return (data ?? []).map((row) => ({ at: row.changed_at, action: row.action, before: row.before, after: row.after }) as HistoryEntry)
    },

    async upload(path, file, onProgress) {
      const token = (await client.auth.getSession()).data.session?.access_token
      if (!token) throw new Error('sem sessão')
      const { Upload } = await import('tus-js-client')
      await new Promise<void>((resolve, reject) => {
        new Upload(file, {
          endpoint: `${url}/storage/v1/upload/resumable`,
          // o Storage só aceita pedaços deste tamanho
          chunkSize: 6 * 1024 * 1024,
          retryDelays: [0, 1000, 3000, 5000],
          // a nova tentativa usa o mesmo caminho: grava por cima do que ficou pela metade
          headers: { Authorization: `Bearer ${token}`, 'x-upsert': 'true' },
          metadata: { bucketName: BUCKET, objectName: path, contentType: file.type, cacheControl: '3600' },
          uploadDataDuringCreation: true,
          removeFingerprintOnSuccess: true,
          onProgress: (sent, total) => onProgress?.(sent / total),
          onError: reject,
          onSuccess: () => resolve(),
        }).start()
      })
    },

    async urls(paths) {
      const { data, error } = await bucket().createSignedUrls(paths, 3600)
      if (error) throw error
      return Object.fromEntries(data.filter((d) => d.signedUrl && d.path).map((d) => [d.path!, d.signedUrl!]))
    },

    async orphans() {
      const { data, error } = await client.rpc('catalog_orphans')
      if (error) fail(error)
      return (data ?? []) as string[]
    },

    async removeFiles(paths) {
      const { error } = await bucket().remove(paths)
      if (error) throw error
    },

    // o canal só é montado quando alguém ouve
    watch: (onChange) => catalogChannel(client).watch(onChange),
  }
}
