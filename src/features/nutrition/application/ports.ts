import type { MealLog } from '../domain/meals'
import type { Menu, Slot } from '../domain/menu'

export interface MealRepository {
  /** O cardápio da conta, ou `null` na primeira visita. */
  menu(): Promise<Menu | null>
  saveMenu(menu: Menu): Promise<void>
  logs(day: string): Promise<MealLog[]>
  /** Um por dia e refeição: grava por cima. */
  save(day: string, log: MealLog): Promise<void>
  remove(day: string, slot: Slot): Promise<void>
  exportAll(): Promise<Record<string, unknown>>
  /** Avisa quando algo mudou, aqui ou em outro aparelho. Devolve como parar de ouvir. */
  watch(onChange: () => void): () => void
}
