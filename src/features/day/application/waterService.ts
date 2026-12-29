import { checkWater, type WaterDay, type WaterLog, type WaterSettings } from '../domain/water'
import { DayError, type WaterRepository } from './ports'
import { assertWritable, dayFor, type Which } from './writable'

export type WaterService = ReturnType<typeof createWaterService>

export function createWaterService(repo: WaterRepository, now: () => Date) {
  return {
    dayOf: (which: Which) => dayFor(which, now()),

    async read(day: string): Promise<WaterDay> {
      const [logs, settings] = await Promise.all([repo.logs(day), repo.settings()])
      return { day, logs, settings }
    },

    async add(day: string, log: WaterLog): Promise<void> {
      assertWritable(day, now())
      if (!Number.isInteger(log.ml) || log.ml < 1 || log.ml > 5000) throw new DayError('Quantidade inválida.')
      await repo.add({ ...log, day })
    },

    async remove(day: string, id: string): Promise<void> {
      assertWritable(day, now())
      await repo.remove(id)
    },

    async saveSettings(settings: WaterSettings): Promise<void> {
      const problem = checkWater(settings)
      if (problem) throw new DayError(problem)
      await repo.saveSettings(settings)
    },

    watch: (onChange: () => void) => repo.watch(onChange),
  }
}
