import type { Slot } from '../domain/menu'

export const SLOT_LABELS: Record<Slot, string> = { breakfast: 'Café da manhã', lunch: 'Almoço', snack: 'Lanche', dinner: 'Jantar' }

export const number = (value: number) => value.toLocaleString('pt-BR')

/** O que foi informado: "comi fora" pode vir sem valores. */
export const nutrition = ({ kcal, protein }: { kcal: number | null; protein: number | null }, unit = 'g de proteína') =>
  [kcal !== null && `${number(kcal)} kcal`, protein !== null && `${number(protein)} ${unit}`].filter(Boolean).join(' · ') || 'sem valores'
