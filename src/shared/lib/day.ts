/** O dia (`AAAA-MM-DD`) de um instante no fuso do app. */
export function localDay(date: Date, timeZone = 'America/Sao_Paulo'): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date)
}

/** O dia do app vira às 04:00: antes disso ainda é o dia anterior. */
export function appDay(date: Date): string {
  return localDay(new Date(date.getTime() - 4 * 3_600_000))
}

export function addDays(day: string, n: number): string {
  return new Date(Date.parse(day) + n * 86_400_000).toISOString().slice(0, 10)
}
