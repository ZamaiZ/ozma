import { checkBatch, checkMedia, cleanName, type Exercise, type ExerciseDraft } from '../domain/exercise'
import { CatalogError, type CatalogRepository, type NewMedia } from './ports'

const EXTENSION: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
}

export type SaveEntry = { draft: ExerciseDraft; media?: NewMedia }

export type CatalogService = ReturnType<typeof createCatalogService>

export function createCatalogService(repo: CatalogRepository, newId: () => string) {
  // o que já subiu numa tentativa anterior não sobe de novo
  const bases = new WeakMap<Blob, string>()
  const sent = new WeakMap<Blob, string>()

  function place(id: string, media: NewMedia) {
    const folder = `exercises/${id}/`
    let base = bases.get(media.file)
    if (!base?.startsWith(folder)) bases.set(media.file, (base = `${folder}${newId()}`))
    return { path: `${base}.${EXTENSION[media.mime]}`, thumbPath: `${base}-thumb.webp` }
  }

  return {
    list: () => repo.list(),

    /** Devolve o que foi gravado, já com a mídia. */
    async save(entries: SaveEntry[], onProgress?: (ratio: number) => void): Promise<ExerciseDraft[]> {
      // confere tudo antes de enviar qualquer arquivo
      const drafts = entries.map(({ draft }) => ({ ...draft, name: cleanName(draft.name) }))
      const problem = checkBatch(drafts, await repo.list())
      if (problem) throw new CatalogError(problem)
      for (const { media } of entries) {
        const check = media && checkMedia({ type: media.mime, size: media.file.size })
        if (check && 'problem' in check) throw new CatalogError(check.problem)
      }

      const total = entries.reduce((sum, { media }) => sum + (media ? media.file.size + media.thumb.size : 0), 0)
      let done = 0
      for (const [i, { media }] of entries.entries()) {
        if (!media) continue
        const { path, thumbPath } = place(drafts[i].id, media)
        for (const [blob, to] of [[media.file, path], [media.thumb, thumbPath]] as const) {
          if (sent.get(blob) !== to) {
            await repo.upload(to, blob, onProgress && ((ratio) => onProgress((done + ratio * blob.size) / total)))
            sent.set(blob, to)
          }
          done += blob.size
        }
        drafts[i].media = { kind: media.kind, path, thumbPath, mime: media.mime, bytes: media.file.size }
      }
      await repo.save(drafts)
      return drafts
    },

    remove: (exercise: Exercise) => repo.remove(exercise.id, exercise.revision),
    history: (id: string) => repo.history(id),
    urls: async (paths: string[]): Promise<Record<string, string>> => (paths.length ? repo.urls(paths) : {}),

    /** Apaga os arquivos que ficaram sem exercício. */
    async cleanup(): Promise<void> {
      const orphans = await repo.orphans()
      if (orphans.length) await repo.removeFiles(orphans)
    },

    watch: (onChange: () => void) => repo.watch(onChange),
  }
}
