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

/** 'HH:MM' de um instante no fuso do app. */
export function localTime(date: Date, timeZone = 'America/Sao_Paulo'): string {
  return new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(date)
}

/** O instante de uma data e hora de relógio no fuso do app. */
export function localInstant(day: string, time: string, timeZone = 'America/Sao_Paulo'): Date {
  const wall = Date.parse(`${day}T${time}:00Z`)
  const guess = new Date(wall)
  const seen = Date.parse(`${localDay(guess, timeZone)}T${localTime(guess, timeZone)}:00Z`)
  return new Date(wall - (seen - wall))
}
