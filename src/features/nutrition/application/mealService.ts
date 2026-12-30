import { DayError } from '../../day/application/ports'
import { assertWritable, dayFor, type Which } from '../../day/application/writable'
import { checkOffMenu, type MealLog } from '../domain/meals'
import type { Menu, Slot } from '../domain/menu'
import type { MealRepository } from './ports'

export type MealDay = { day: string; menu: Menu; logs: MealLog[] }
export type MealService = ReturnType<typeof createMealService>

export function createMealService(repo: MealRepository, base: Menu, now: () => Date) {
  const writable = (day: string) => assertWritable(day, now())

  /** Na primeira visita, ou quando o cardápio de base ganha versão nova, ele é gravado na conta. */
  async function menu() {
    const saved = await repo.menu()
    if (saved && saved.version >= base.version) return saved
    await repo.saveMenu(base)
    return base
  }

  return {
    dayOf: (which: Which) => dayFor(which, now()),
    instant: () => now().toISOString(),

    async read(day: string): Promise<MealDay> {
      const [current, logs] = await Promise.all([menu(), repo.logs(day)])
      return { day, menu: current, logs }
    },

    async save(day: string, log: MealLog): Promise<void> {
      writable(day)
      const problem = log.source === 'off' ? checkOffMenu(log) : null
      if (problem) throw new DayError(problem)
      await repo.save(day, log)
    },

    async remove(day: string, slot: Slot): Promise<void> {
      writable(day)
      await repo.remove(day, slot)
    },

    /** Tira as trocas não marcadas do dia. */
    async reset(day: string): Promise<void> {
      writable(day)
      for (const log of await repo.logs(day)) if (!log.eatenAt) await repo.remove(day, log.slot)
    },

    watch: (onChange: () => void) => repo.watch(onChange),
  }
}
