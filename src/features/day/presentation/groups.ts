export type Group = 'essential' | 'suggested'

export const GROUPS: { value: Group; label: string }[] = [
  { value: 'essential', label: 'Essencial' },
  { value: 'suggested', label: 'Sugerido' },
]

export const groupOf = (item: { essential: boolean }): Group => (item.essential ? 'essential' : 'suggested')
