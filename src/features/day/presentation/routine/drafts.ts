import type { NewEntry } from '../../application/dayService'
import { checkItem, type Block, type ItemDraft } from '../../domain/item'
import { MAX_ESSENTIALS } from '../../domain/essentials'
import type { Group } from '../groups'

/** Um item sendo escrito na gaveta. */
export type Draft = { key: string; group: Group; title: string; block: Block; time: string }

export const MAX_DRAFTS = 30

let made = 0
export const emptyDraft = (group: Group, block: Block = 'morning'): Draft => ({ key: `d${++made}`, group, title: '', block, time: '' })

export const toItem = (d: Draft): ItemDraft => ({ title: d.title, block: d.block, time: d.time || null })

export const toEntry = (d: Draft): NewEntry => ({ key: d.key, draft: toItem(d), essential: d.group === 'essential' })

export const isBlank = (d: Draft) => !d.title.trim() && !d.time

export type Status = 'empty' | 'incomplete' | 'ready'
export const statusOf = (d: Draft): Status => (isBlank(d) ? 'empty' : checkItem(toItem(d)) ? 'incomplete' : 'ready')

export const countEssentials = (drafts: Draft[]) => drafts.filter((d) => d.group === 'essential').length

/** `held` essenciais já existem: os que passarem das vagas viram sugeridos. */
export function fitEssentials(drafts: Draft[], held: number): Draft[] {
  let left = MAX_ESSENTIALS - held
  return drafts.map((d) => (d.group !== 'essential' || left-- > 0 ? d : { ...d, group: 'suggested' }))
}
