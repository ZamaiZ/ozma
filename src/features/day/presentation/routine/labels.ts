import type { Item } from '../../domain/item'

/** O nome que vai para a tela: o de algo a reduzir é sempre o apelido. */
export const labelOf = (item: Pick<Item, 'kind' | 'title' | 'nickname'>) => (item.kind === 'reduce' ? (item.nickname ?? 'Sem apelido') : item.title)
