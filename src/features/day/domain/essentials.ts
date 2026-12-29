import { addDays } from '../../../shared/lib/day'

export const MAX_ESSENTIALS = 3

/** Intervalo semiaberto: vale no dia D quando validFrom <= D < validUntil. */
export type Period = { id: string; itemId: string; validFrom: string; validUntil: string | null }

const covers = (p: Period, day: string) => p.validFrom <= day && (p.validUntil === null || day < p.validUntil)

export function essentialIdsOn(periods: Period[], day: string): Set<string> {
  return new Set(periods.filter((p) => covers(p, day)).map((p) => p.itemId))
}

/** Quantos essenciais ainda cabem a partir de `from`. A contagem só sobe onde um período começa. */
export function essentialSlots(periods: Period[], from: string): number {
  const days = [from, ...periods.map((p) => p.validFrom).filter((day) => day > from)]
  const busiest = Math.max(...days.map((day) => periods.filter((p) => covers(p, day)).length))
  return Math.max(0, MAX_ESSENTIALS - busiest)
}

/** Algum dia a partir de `from` já tem 3? */
export const essentialsFull = (periods: Period[], from: string) => essentialSlots(periods, from) === 0

export type EssentialChange =
  | { type: 'none' }
  | { type: 'open'; itemId: string; validFrom: string }
  | { type: 'reopen'; periodId: string }
  | { type: 'close'; periodId: string; validUntil: string }

/**
 * Troca de essencial vale a partir de amanhã, para o dia atual não ser
 * ajustado à noite. No primeiro dia não há histórico a proteger.
 */
export function planEssentialChange(periods: Period[], { itemId, essential }: { itemId: string; essential: boolean }, today: string): EssentialChange {
  const firstDay = !periods.some((p) => p.validFrom < today)
  const own = periods.filter((p) => p.itemId === itemId)
  const open = own.find((p) => p.validUntil === null)
  const tomorrow = addDays(today, 1)

  if (essential) {
    if (open) return { type: 'none' }
    const leaving = own.find((p) => p.validFrom <= today && p.validUntil === tomorrow)
    if (leaving) return { type: 'reopen', periodId: leaving.id }
    return { type: 'open', itemId, validFrom: firstDay ? today : tomorrow }
  }

  if (!open) return { type: 'none' }
  const neverEffective = firstDay || open.validFrom > today
  return { type: 'close', periodId: open.id, validUntil: neverEffective ? open.validFrom : tomorrow }
}
