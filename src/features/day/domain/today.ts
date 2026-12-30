import { essentialIdsOn, type Period } from './essentials'
import { compareItems, type Block, type Item } from './item'

/** O que o dia precisa: `checked` são os itens marcados. */
export type DayRecords = { items: Item[]; periods: Period[]; checked: string[] }
export type Row = { id: string; title: string; block: Block; time: string | null; done: boolean }
export type TodayView = {
  day: string
  essentials: Row[]
  suggested: Row[]
  firstAccess: boolean
}

export function buildToday({ items, periods, checked }: DayRecords, day: string): TodayView {
  const essential = essentialIdsOn(periods, day)
  const done = new Set(checked)
  const sorted = [...items].sort(compareItems)
  const rows: Row[] = sorted.flatMap((i) =>
    // arquivado continua visível no dia em que ainda é essencial
    i.active || essential.has(i.id) ? [{ id: i.id, title: i.title, block: i.block, time: i.time, done: done.has(i.id) }] : [],
  )
  return {
    day,
    essentials: rows.filter((r) => essential.has(r.id)),
    suggested: rows.filter((r) => !essential.has(r.id)),
    firstAccess: items.length === 0,
  }
}

export function withCheck(view: TodayView, itemId: string, done: boolean): TodayView {
  const mark = (rows: Row[]) => rows.map((r) => (r.id === itemId ? { ...r, done } : r))
  return { ...view, essentials: mark(view.essentials), suggested: mark(view.suggested) }
}

export const progress = (view: TodayView) => ({ done: view.essentials.filter((r) => r.done).length, total: view.essentials.length })
