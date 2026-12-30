/** Catálogo em memória, com o mesmo cuidado de revisão do banco. */
import { CatalogError, type CatalogRepository, type NewMedia } from '../../src/features/catalog/application/ports'
import type { Exercise, ExerciseDraft, HistoryEntry } from '../../src/features/catalog/domain/exercise'

export const draft = (over: Partial<ExerciseDraft> = {}): ExerciseDraft => ({
  id: 'novo',
  name: 'Supino reto',
  measure: 'reps',
  active: true,
  muscles: [{ muscle: 'peito_esternal', role: 'principal' }],
  media: null,
  revision: null,
  ...over,
})

export const exercise = (over: Partial<Exercise> = {}): Exercise => ({ ...draft(), id: 'e1', revision: 1, createdAt: '2026-12-29T12:00:00Z', ...over })

export const media = (): NewMedia => ({ file: new Blob(['foto'], { type: 'image/jpeg' }), thumb: new Blob(['mini'], { type: 'image/webp' }), kind: 'image', mime: 'image/jpeg' })

export function memoryCatalog(start: { exercises?: Exercise[]; orphans?: string[]; history?: HistoryEntry[] } = {}) {
  let calls = 0
  let notify = () => {}
  const state = {
    exercises: [...(start.exercises ?? [])],
    saves: [] as ExerciseDraft[][],
    uploaded: [] as string[],
    removed: [] as string[],
    listed: 0,
    failUpload: (_n: number) => false,
    failList: false,
    /** Simula a mudança feita em outro aparelho. */
    changed: () => notify(),
    repo: null as unknown as CatalogRepository,
  }
  const stale = () => new CatalogError('Alguém alterou este exercício. Reabra e tente de novo.')

  state.repo = {
    async list() {
      state.listed++
      if (state.failList) throw new Error('sem rede')
      return state.exercises.map((e) => ({ ...e }))
    },
    async save(drafts) {
      for (const d of drafts) {
        const found = state.exercises.find((e) => e.id === d.id)
        if (d.revision === null ? found : found?.revision !== d.revision) throw stale()
      }
      state.saves.push(drafts)
      for (const d of drafts) {
        const saved = { ...d, revision: (d.revision ?? 0) + 1, createdAt: '2026-12-29T12:00:00Z' }
        const at = state.exercises.findIndex((e) => e.id === d.id)
        if (at < 0) state.exercises.push(saved)
        else state.exercises[at] = { ...saved, createdAt: state.exercises[at].createdAt }
      }
    },
    async remove(id, revision) {
      if (state.exercises.find((e) => e.id === id)?.revision !== revision) throw stale()
      state.exercises = state.exercises.filter((e) => e.id !== id)
    },
    history: async () => start.history ?? [],
    async upload(path, _file, onProgress) {
      if (state.failUpload(++calls)) throw new Error('sem rede')
      onProgress?.(0.5)
      onProgress?.(1)
      state.uploaded.push(path)
    },
    urls: async (paths) => Object.fromEntries(paths.map((p) => [p, `https://arquivos.test/${p}`])),
    orphans: async () => start.orphans ?? [],
    removeFiles: async (paths) => void state.removed.push(...paths),
    watch(onChange) {
      notify = onChange
      return () => void (notify = () => {})
    },
  }
  return state
}
