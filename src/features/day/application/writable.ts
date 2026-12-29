import { addDays, appDay } from '../../../shared/lib/day'
import { DayError } from './ports'

export type Which = 'today' | 'yesterday'

/** O dia que "Hoje" ou "Ontem" significa agora; vira às 04:00. */
export const dayFor = (which: Which, now: Date) => (which === 'today' ? appDay(now) : addDays(appDay(now), -1))

/** Só hoje e ontem aceitam gravação. */
export function assertWritable(day: string, now: Date) {
  if (day !== dayFor('today', now) && day !== dayFor('yesterday', now)) throw new DayError('Só dá para editar hoje e ontem.')
}
