import type { Period } from '../domain/essentials'
import type { Item, ItemDraft, Trigger } from '../domain/item'
import type { DayRecords } from '../domain/today'

/** A mensagem vai para a tela: nunca leva título, apelido ou nota. */
export class DayError extends Error {
  name = 'DayError'
}

export interface DayRepository {
  read(day: string): Promise<DayRecords>
  items(): Promise<Item[]>
  periods(): Promise<Period[]>
  /** Devolve o id do item novo. */
  addItem(item: ItemDraft & { position: number }): Promise<string>
  updateItem(id: string, patch: Partial<ItemDraft> & { active?: boolean; position?: number }): Promise<void>
  /** Só para desfazer uma criação pela metade: na tela, remover arquiva. */
  removeItem(id: string): Promise<void>
  openPeriod(itemId: string, from: string): Promise<void>
  setPeriodEnd(periodId: string, until: string | null): Promise<void>
  /** Marcar o que já está marcado não é erro. */
  check(itemId: string, day: string): Promise<void>
  uncheck(itemId: string, day: string): Promise<void>
  addUse(use: { itemId: string; day: string; trigger: Trigger; note: string | null }): Promise<string>
  removeUse(id: string): Promise<void>
  /** Tudo o que já foi marcado ou registrado num item. `createdAt` é um instante ISO. */
  history(itemId: string): Promise<{ createdAt: string; checks: string[]; uses: { day: string; trigger: Trigger }[] }>
  exportAll(): Promise<Record<string, unknown>>
  /** Avisa quando algo mudou, aqui ou em outro aparelho. Devolve como parar de ouvir. */
  watch(onChange: () => void): () => void
}
