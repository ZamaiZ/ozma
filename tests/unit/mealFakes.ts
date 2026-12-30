/** Dublê das refeições: um repositório em memória. */
import type { MealRepository } from '../../src/features/nutrition/application/ports'
import type { MealLog } from '../../src/features/nutrition/domain/meals'
import type { Menu } from '../../src/features/nutrition/domain/menu'
import { userChannel } from '../../src/shared/infra/userChannel'
import { fakeClient } from './dayFakes'

export function memoryMeals(seed: { menu?: Menu; logs?: (MealLog & { day: string })[] } = {}) {
  const db = { menu: seed.menu ?? null, menuSaves: 0, logs: (seed.logs ?? []).map((l) => ({ ...l })) }
  const realtime = userChannel(fakeClient().client)
  const repo: MealRepository = {
    menu: async () => db.menu,
    saveMenu: async (menu) => {
      db.menu = menu
      db.menuSaves++
    },
    logs: async (day) => db.logs.filter((l) => l.day === day).map(({ day: _, ...log }) => log),
    save: async (day, log) => void (db.logs = [...db.logs.filter((l) => l.day !== day || l.slot !== log.slot), { ...log, day }]),
    remove: async (day, slot) => void (db.logs = db.logs.filter((l) => l.day !== day || l.slot !== slot)),
    exportAll: async () => ({ cardapio: db.menu, registros: db.logs }),
    watch: realtime.watch,
  }
  return { repo, db }
}
