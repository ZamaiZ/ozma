/** Água: garrafas, meta e volumes. Tudo em ml. */
export type WaterSettings = { goalMl: number; bottleMl: number; sipMl: number }
export type WaterLog = { id: string; ml: number; goalMl: number }
/** `logs` na ordem em que foram feitos. */
export type WaterDay = { day: string; logs: WaterLog[]; settings: WaterSettings }

export const WATER_DEFAULTS: WaterSettings = { goalMl: 4000, bottleMl: 1000, sipMl: 100 }
const MAX_BOTTLES = 12

export const waterTotal = (logs: WaterLog[]) => logs.reduce((sum, l) => sum + l.ml, 0)

/** Hoje vale a meta atual; um dia passado, a que valia no último lançamento. */
export const dayGoal = ({ logs, settings }: WaterDay, isToday: boolean) => (isToday ? settings.goalMl : (logs.at(-1)?.goalMl ?? settings.goalMl))

/** Quanto cada garrafa está cheia, de 0 a 1: as que cabem na meta e, passando delas, mais uma. */
export function bottleFills(totalMl: number, goalMl: number, bottleMl: number): number[] {
  const fit = Math.ceil(goalMl / bottleMl)
  const count = fit + (totalMl > fit * bottleMl ? 1 : 0)
  return Array.from({ length: count }, (_, i) => Math.min(1, Math.max(0, (totalMl - i * bottleMl) / bottleMl)))
}

const within = (n: number, min: number, max: number) => Number.isInteger(n) && n >= min && n <= max

export function checkWater({ goalMl, bottleMl, sipMl }: WaterSettings): string | null {
  if (!within(goalMl, 500, 10000)) return 'A meta vai de 0,5 a 10 litros.'
  if (!within(bottleMl, 200, 2000)) return 'A garrafa vai de 200 a 2000 ml.'
  if (!within(sipMl, 20, 500)) return 'O gole vai de 20 a 500 ml.'
  if (Math.ceil(goalMl / bottleMl) > MAX_BOTTLES) return `Use no máximo ${MAX_BOTTLES} garrafas: aumente a garrafa ou baixe a meta.`
  return null
}

const liters = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 })
export const formatLiters = (ml: number) => liters.format(ml / 1000)
export const formatVolume = (ml: number) => (ml < 1000 ? `${ml} ml` : `${formatLiters(ml)} L`)
