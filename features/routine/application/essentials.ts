import { addDays } from "./day"

export const MAX_ESSENTIALS = 3

/** Intervalo semiaberto: vale no dia D quando validFrom <= D < validUntil. */
export type EssentialPeriod = {
  id: string
  itemId: string
  validFrom: string
  validUntil: string | null
}

export function coversDay(period: EssentialPeriod, day: string) {
  return (
    period.validFrom <= day &&
    (period.validUntil === null || day < period.validUntil)
  )
}

export function essentialIdsOn(
  periods: readonly EssentialPeriod[],
  day: string
) {
  return new Set(
    periods.filter((period) => coversDay(period, day)).map((p) => p.itemId)
  )
}

export type EssentialChange =
  | { type: "none" }
  | { type: "open"; itemId: string; validFrom: string }
  | { type: "reopen"; periodId: string }
  | { type: "close"; periodId: string; validUntil: string }

/**
 * Troca de essencial vale a partir de amanhã, para o dia atual não ser
 * ajustado à noite. No primeiro dia não há histórico a proteger.
 */
export function planEssentialChange(
  periods: readonly EssentialPeriod[],
  { itemId, essential }: { itemId: string; essential: boolean },
  today: string
): EssentialChange {
  const firstDay = !periods.some((period) => period.validFrom < today)
  const own = periods.filter((period) => period.itemId === itemId)
  const open = own.find((period) => period.validUntil === null)
  const tomorrow = addDays(today, 1)

  if (essential) {
    if (open) return { type: "none" }
    const leaving = own.find(
      (period) => period.validFrom <= today && period.validUntil === tomorrow
    )
    if (leaving) return { type: "reopen", periodId: leaving.id }
    return { type: "open", itemId, validFrom: firstDay ? today : tomorrow }
  }

  if (!open) return { type: "none" }
  const neverEffective = firstDay || open.validFrom > today
  return {
    type: "close",
    periodId: open.id,
    validUntil: neverEffective ? open.validFrom : tomorrow,
  }
}
