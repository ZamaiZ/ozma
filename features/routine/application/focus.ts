import type { FocusOutcome } from "./contracts"

export const focusDurations = [25, 50, 90] as const
export const FOCUS_DEFAULT_MINUTES = 90
export const FOCUS_MINIMUM_MINUTES = 25
export const FOCUS_MAXIMUM_MINUTES = 600

const contactOutcomes: readonly FocusOutcome[] = [
  "charge",
  "proposal",
  "application",
]

export function isContactOutcome(outcome: FocusOutcome | null) {
  return outcome !== null && contactOutcomes.includes(outcome)
}

/** Um registro por dia: minutos somam e o resultado com contato prevalece. */
export function mergeFocus(
  previous: { minutes: number | null; outcome: FocusOutcome | null } | null,
  next: { minutes: number; outcome: FocusOutcome | null }
) {
  const previousOutcome = previous?.outcome ?? null
  return {
    minutes: Math.min(
      (previous?.minutes ?? 0) + next.minutes,
      FOCUS_MAXIMUM_MINUTES
    ),
    outcome:
      isContactOutcome(previousOutcome) && !isContactOutcome(next.outcome)
        ? previousOutcome
        : next.outcome,
  }
}
