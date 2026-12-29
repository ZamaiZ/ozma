import type { Block } from '../domain/item'

export const BLOCKS: { value: Block; label: string }[] = [
  { value: 'morning', label: 'Manhã' },
  { value: 'afternoon', label: 'Tarde' },
  { value: 'night', label: 'Noite' },
]
