export type Block = 'morning' | 'afternoon' | 'night'

/** Um hábito da rotina. */
export type Item = {
  id: string
  title: string
  block: Block
  time: string | null
  position: number
  active: boolean
}
export type ItemDraft = Pick<Item, 'title' | 'block' | 'time'>

/** O que falta para gravar, ou `null`. Os limites são os do banco. */
export function checkItem(d: ItemDraft): string | null {
  const title = d.title.trim()
  if (!title) return 'Dê um nome.'
  if (title.length > 60) return 'Use até 60 caracteres.'
  return d.time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(d.time) ? 'Horário inválido.' : null
}

const RANK: Record<Block, number> = { morning: 0, afternoon: 1, night: 2 }

/** Período do dia, depois horário (sem horário no fim), depois a posição. */
export function compareItems(a: Item, b: Item): number {
  return (
    RANK[a.block] - RANK[b.block] ||
    (a.time ?? '99:99').localeCompare(b.time ?? '99:99') ||
    a.position - b.position
  )
}
