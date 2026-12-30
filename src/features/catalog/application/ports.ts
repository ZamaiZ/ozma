import type { Exercise, ExerciseDraft, HistoryEntry } from '../domain/exercise'

/** A mensagem vai direto para a tela. */
export class CatalogError extends Error {}

export interface CatalogRepository {
  list(): Promise<Exercise[]>
  /** Tudo ou nada; recusa quem foi mudado ou excluído desde a leitura. */
  save(drafts: ExerciseDraft[]): Promise<void>
  remove(id: string, revision: number): Promise<void>
  history(id: string): Promise<HistoryEntry[]>
  upload(path: string, file: Blob, onProgress?: (ratio: number) => void): Promise<void>
  /** Endereços temporários para mostrar os arquivos. */
  urls(paths: string[]): Promise<Record<string, string>>
  /** Arquivos que nenhum exercício usa há mais de um dia. */
  orphans(): Promise<string[]>
  removeFiles(paths: string[]): Promise<void>
  /** Avisa quando o catálogo mudou, aqui ou em outro aparelho. Devolve como parar de ouvir. */
  watch(onChange: () => void): () => void
}

/** Um arquivo escolhido na tela, já com a miniatura. */
export type NewMedia = { file: Blob; thumb: Blob; kind: 'image' | 'video'; mime: string }
