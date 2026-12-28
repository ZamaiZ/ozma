export const APP_TIME_ZONE = "America/Sao_Paulo"
export const DAY_ROLLOVER_HOUR = 4

/** Mesma regra da função SQL `routine_trained_on`: o dia vira às 04:00. */
export function toLocalDate(
  instant: Date,
  timeZone: string = APP_TIME_ZONE
): string {
  const shifted = new Date(instant.getTime() - DAY_ROLLOVER_HOUR * 3_600_000)
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(shifted)
}

export function addDays(localDate: string, days: number): string {
  return new Date(Date.parse(localDate) + days * 86_400_000)
    .toISOString()
    .slice(0, 10)
}

export function cycleDay(startedOn: string, localDate: string): number {
  return (
    Math.round((Date.parse(localDate) - Date.parse(startedOn)) / 86_400_000) + 1
  )
}

/** Recebe os dias do ciclo em ordem, sem buracos. */
export function countComebacks(fulfilled: readonly boolean[]): number {
  return fulfilled.filter((done, i) => done && i > 0 && !fulfilled[i - 1])
    .length
}
