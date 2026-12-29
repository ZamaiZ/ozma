export type Kind = 'do' | 'reduce'
export type Block = 'morning' | 'afternoon' | 'night'

/** `do` é um hábito a fazer; `reduce` é algo a reduzir, que as telas mostram pelo apelido. */
export type Item = {
  id: string
  kind: Kind
  title: string
  nickname: string | null
  block: Block | null
  time: string | null
  position: number
  active: boolean
}
export type ItemDraft = Pick<Item, 'kind' | 'title' | 'nickname' | 'block' | 'time'>

export const TRIGGERS = ['message', 'meetup', 'alone', 'boredom', 'anxiety', 'tired', 'other'] as const
export type Trigger = (typeof TRIGGERS)[number]

/** O que falta para gravar, ou `null`. Os limites são os do banco. */
export function checkItem(d: ItemDraft): string | null {
  const title = d.title.trim()
  if (!title) return 'Dê um nome.'
  if (title.length > 60) return 'Use até 60 caracteres.'
  if (d.kind === 'reduce') {
    const nickname = d.nickname?.trim() ?? ''
    if (!nickname) return 'Dê um apelido: é o que aparece nas telas.'
    return nickname.length > 24 ? 'O apelido tem até 24 caracteres.' : null
  }
  if (!d.block) return 'Escolha o período do dia.'
  return d.time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(d.time) ? 'Horário inválido.' : null
}

const RANK: Record<Block, number> = { morning: 0, afternoon: 1, night: 2 }

/** Período do dia, depois horário (sem horário no fim), depois a posição. */
export function compareItems(a: Item, b: Item): number {
  return (
    (a.block ? RANK[a.block] : 3) - (b.block ? RANK[b.block] : 3) ||
    (a.time ?? '99:99').localeCompare(b.time ?? '99:99') ||
    a.position - b.position
  )
}
