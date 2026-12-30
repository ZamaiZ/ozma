import type { MealLog } from '../domain/meals'
import type { Slot } from '../domain/menu'

/** Ainda não confirmado pelo banco: o registro novo, ou `null` para uma retirada. */
export type Entry = { slot: Slot; log: MealLog | null }
/** Por `dia:refeição`. */
export type Pending = ReadonlyMap<string, Entry>
/** `settled` chega quando uma gravação termina; se ela falhou, sem nada confirmado. */
type News = { pending: Pending; settled?: { day: string; entries: Entry[] } }
export type Outbox = ReturnType<typeof createOutbox>

export const applied = (logs: MealLog[], entries: Iterable<Entry>) => {
  for (const { slot, log } of entries) logs = [...logs.filter((l) => l.slot !== slot), ...(log ? [log] : [])]
  return logs
}

/**
 * Por onde saem as gravações de todas as telas (o Hoje, o "+" e Refeições): uma fila só, na ordem dos toques,
 * e todas veem na hora o que ainda não foi confirmado.
 */
export function createOutbox() {
  let pending: Pending = new Map()
  let queue = Promise.resolve()
  const listeners = new Set<(news: News) => void>()
  const tell = (settled?: News['settled']) => listeners.forEach((listener) => listener({ pending, settled }))

  return {
    pending: () => pending,
    on(listener: (news: News) => void) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    write(day: string, entries: Entry[], send: () => Promise<void>, failed: (error: unknown) => void) {
      const keys = entries.map((entry) => [`${day}:${entry.slot}`, entry] as const)
      pending = new Map([...pending, ...keys])
      tell()
      queue = queue.then(async () => {
        let confirmed = entries
        try {
          await send()
        } catch (error) {
          confirmed = []
          failed(error)
        }
        const left = new Map(pending)
        // um toque mais novo sobre a mesma refeição ainda vai gravar
        for (const [key, entry] of keys) if (left.get(key) === entry) left.delete(key)
        pending = left
        tell({ day, entries: confirmed })
      })
    },
  }
}
