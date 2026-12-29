/** Sono: a noite vai de `sleptAt` a `wokeAt` (instantes ISO) e pertence à data em que se acorda. */
import { addDays, localDay, localInstant, localTime } from '../../../shared/lib/day'

export type Night = { id: string; sleptAt: string; wokeAt: string | null }
export type Targets = { sleep: string | null; wake: string | null }
export type SleepView = { day: string; night: Night | null; open: Night | null; action: 'wake' | 'sleep'; targets: Targets }

const MINUTE = 60_000
const MAX_MS = 18 * 60 * MINUTE
const TOO_LONG = 'Uma noite dura de 1 minuto a 18 horas.'

export const nightDate = (n: Night) => (n.wokeAt ? localDay(new Date(n.wokeAt)) : null)

// por minuto de relógio: a conta bate com os horários mostrados
const minute = (iso: string) => Math.floor(Date.parse(iso) / MINUTE)
export const minutesSlept = (n: Night) => (n.wokeAt ? minute(n.wokeAt) - minute(n.sleptAt) : null)

export function formatSlept(minutes: number): string {
  const rest = minutes % 60
  return `${Math.floor(minutes / 60)} h${rest ? ` ${String(rest).padStart(2, '0')}` : ''}`
}

/** Um "Fui dormir" sem "Acordei" vale por 18 horas. */
export const isExpired = (open: Night, now: Date) => now.getTime() - Date.parse(open.sleptAt) > MAX_MS

/** `date` é a de acordar; dormir "depois" de acordar quer dizer no dia anterior. */
export function nightTimes(date: string, slept: string, woke: string) {
  const from = slept >= woke ? addDays(date, -1) : date
  return { sleptAt: localInstant(from, slept).toISOString(), wokeAt: localInstant(date, woke).toISOString() }
}

/** O instante mais recente, não futuro, com aquela hora. */
export function latestAt(time: string, now: Date): string {
  const today = localInstant(localDay(now), time)
  return (today <= now ? today : localInstant(addDays(localDay(now), -1), time)).toISOString()
}

export function checkNight(sleptAt: string, wokeAt: string, now: Date): string | null {
  if (Date.parse(wokeAt) > now.getTime()) return 'Essa hora ainda não chegou.'
  const ms = Date.parse(wokeAt) - Date.parse(sleptAt)
  return ms < MINUTE || ms > MAX_MS ? TOO_LONG : null
}

/** "Acordei" se há noite em aberto, ou de manhã (04:00 às 15:00) sem a noite registrada. */
export function mainAction(open: Night | null, night: Night | null, now: Date): 'wake' | 'sleep' {
  if (open) return 'wake'
  const time = localTime(now)
  return !night && time >= '04:00' && time < '15:00' ? 'wake' : 'sleep'
}

/** A noite de "hoje": quem acorda antes das 04:00 já está na data seguinte do calendário. */
export function currentNight(nights: Night[], day: string, now: Date): Night | null {
  const dated = (date: string) => nights.find((n) => nightDate(n) === date)
  return dated(localDay(now)) ?? dated(day) ?? null
}
