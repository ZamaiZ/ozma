import type { Period } from '../domain/essentials'
import type { Item, ItemDraft, Trigger } from '../domain/item'
import type { Night, Targets } from '../domain/sleep'
import type { DayRecords } from '../domain/today'
import type { WaterLog, WaterSettings } from '../domain/water'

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

export interface WaterRepository {
  /** Os lançamentos do dia, na ordem em que foram feitos. */
  logs(day: string): Promise<WaterLog[]>
  add(log: WaterLog & { day: string }): Promise<void>
  remove(id: string): Promise<void>
  /** Os padrões quando a conta ainda não ajustou nada. */
  settings(): Promise<WaterSettings>
  saveSettings(settings: WaterSettings): Promise<void>
  exportAll(): Promise<Record<string, unknown>>
  watch(onChange: () => void): () => void
}

export interface SleepRepository {
  /** Noites fechadas cujas datas estão na lista. */
  nights(dates: string[]): Promise<Night[]>
  openNight(): Promise<Night | null>
  insert(night: { sleptAt: string; wokeAt: string | null }): Promise<string>
  update(id: string, patch: { sleptAt?: string; wokeAt?: string | null }): Promise<void>
  remove(id: string): Promise<void>
  targets(): Promise<Targets>
  saveTargets(targets: Targets): Promise<void>
  exportAll(): Promise<Record<string, unknown>>
  watch(onChange: () => void): () => void
}
