import { addDays } from '../../../shared/lib/day'
import type { Kind, Trigger } from './item'

/** Quantos dias a grade do detalhe mostra. */
export const WINDOW = 30

/** `since` é o dia em que o item nasceu. */
export type HistoryRecords = { since: string; checks: string[]; uses: { day: string; trigger: Trigger }[] }
/** `count` é 0 ou 1 num hábito, e o número de usos em algo a reduzir. `before`: o item ainda não existia. */
export type HistoryDay = { day: string; count: number; before: boolean }
export type History = {
  days: HistoryDay[]
  /** Dias da grade com algum registro, e dias da grade em que o item existia. */
  marked: number
  counted: number
  /** Desde sempre, não só da grade. */
  total: number
  /** Os três que mais vieram antes. */
  triggers: { trigger: Trigger; count: number }[]
}

export function buildHistory(kind: Kind, { since, checks, uses }: HistoryRecords, today: string): History {
  const dates = kind === 'do' ? checks : uses.map((u) => u.day)
  const perDay = new Map<string, number>()
  for (const day of dates) perDay.set(day, (perDay.get(day) ?? 0) + 1)

  const days = Array.from({ length: WINDOW }, (_, i) => {
    const day = addDays(today, i - (WINDOW - 1))
    const count = perDay.get(day) ?? 0
    return { day, count, before: count === 0 && day < since }
  })

  const triggers = new Map<Trigger, number>()
  if (kind === 'reduce') for (const { trigger } of uses) triggers.set(trigger, (triggers.get(trigger) ?? 0) + 1)

  return {
    days,
    marked: days.filter((d) => d.count > 0).length,
    counted: days.filter((d) => !d.before).length,
    total: dates.length,
    triggers: [...triggers]
      .map(([trigger, count]) => ({ trigger, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 3),
  }
}
