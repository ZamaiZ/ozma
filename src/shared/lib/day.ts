/** O dia (`AAAA-MM-DD`) de um instante no fuso do app. */
export function localDay(date: Date, timeZone = 'America/Sao_Paulo'): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date)
}
