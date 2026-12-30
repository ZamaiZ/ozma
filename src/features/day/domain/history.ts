import { addDays } from '../../../shared/lib/day'

/** Quantos dias a grade do detalhe mostra. */
export const WINDOW = 30

/** `since` é o dia em que o item nasceu. */
export type HistoryRecords = { since: string; checks: string[] }
/** `before`: o item ainda não existia. */
export type HistoryDay = { day: string; done: boolean; before: boolean }
export type History = {
  days: HistoryDay[]
  /** Dias da grade marcados, e dias da grade em que o item existia. */
  marked: number
  counted: number
  /** Desde sempre, não só da grade. */
  total: number
}

export function buildHistory({ since, checks }: HistoryRecords, today: string): History {
  const checked = new Set(checks)
  const days = Array.from({ length: WINDOW }, (_, i) => {
    const day = addDays(today, i - (WINDOW - 1))
    const done = checked.has(day)
    return { day, done, before: !done && day < since }
  })

  return {
    days,
    marked: days.filter((d) => d.done).length,
    counted: days.filter((d) => !d.before).length,
    total: checked.size,
  }
}
