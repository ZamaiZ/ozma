/** Máscaras numéricas: recebem o que está no campo e devolvem como deve ficar. */

const digits = (input: string, max: number) => input.replace(/\D/g, '').slice(0, max)

/** Altura em metros: "173" vira "1,73". */
export function maskHeight(input: string): string {
  const d = digits(input, 3)
  return d.length > 1 ? `${d[0]},${d.slice(1)}` : d
}

/** `dd/mm/aaaa`. A barra só aparece quando há um número depois dela, para apagar não travar. */
export function maskDate(input: string): string {
  const d = digits(input, 8)
  return [d.slice(0, 2), d.slice(2, 4), d.slice(4)].filter(Boolean).join('/')
}

/** `dd/mm/aaaa` completo e que existe no calendário vira `aaaa-mm-dd`; o resto é `null`. */
export function dateToISO(text: string): string | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text)
  if (!match) return null
  const iso = `${match[3]}-${match[2]}-${match[1]}`
  const date = new Date(`${iso}T00:00:00Z`)
  // 31/02 é aceito pelo Date e vira março: só vale o que volta igual
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === iso ? iso : null
}

export const isoToDate = (iso: string | null) => (iso ? iso.split('-').reverse().join('/') : '')
