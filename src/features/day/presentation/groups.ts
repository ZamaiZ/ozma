import { FaArrowTrendDown } from 'react-icons/fa6'
import type { Block, Kind, Trigger } from '../domain/item'
import { blockOf } from './blocks'

export type Group = 'essential' | 'suggested' | 'reduce'

export const GROUPS: { value: Group; label: string }[] = [
  { value: 'essential', label: 'Essencial' },
  { value: 'suggested', label: 'Sugerido' },
  { value: 'reduce', label: 'A reduzir' },
]

export const groupOf = (item: { kind: Kind; essential: boolean }): Group => (item.kind === 'reduce' ? 'reduce' : item.essential ? 'essential' : 'suggested')

/** O ícone de um item: o período do dia, ou a seta que desce. */
export const iconOf = (kind: Kind, block: Block | null) => (kind === 'reduce' || !block ? FaArrowTrendDown : blockOf(block).Icon)

export const TRIGGER_LABELS: Record<Trigger, string> = {
  message: 'Mensagem',
  meetup: 'Encontro',
  alone: 'Sozinho em casa',
  boredom: 'Tédio',
  anxiety: 'Ansiedade',
  tired: 'Cansaço',
  other: 'Outro',
}
