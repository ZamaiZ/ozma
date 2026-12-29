import type { Block } from './item'

export type Pasted = { title: string; block: Block | null; time: string | null }

const BULLET = /^\s*(?:[-*•–]|\d{1,2}[.)]|\[[ x]?\])\s+/i
// "07:30", "7h" ou "7h30"
const CLOCK = String.raw`(\d{1,2})(?::(\d{2})|h(\d{2})?)`
const LEADING = new RegExp(String.raw`^${CLOCK}\s*[-–:]?\s+(.+)$`, 'i')
const TRAILING = new RegExp(String.raw`^(.+?)\s*[-–@]?\s+(?:às\s+)?${CLOCK}$`, 'i')

const blockOf = (hour: number): Block => (hour >= 4 && hour < 12 ? 'morning' : hour >= 12 && hour < 18 ? 'afternoon' : 'night')

function readLine(line: string): Pasted {
  const lead = LEADING.exec(line)
  const trail = lead ? null : TRAILING.exec(line)
  const [title, h, colon, afterH] = lead ? [lead[4], lead[1], lead[2], lead[3]] : trail ? [trail[1], trail[2], trail[3], trail[4]] : []
  const hour = Number(h)
  const minute = Number(colon ?? afterH ?? 0)
  if (title === undefined || hour > 23 || minute > 59) return { title: line, block: null, time: null }
  return { title, block: blockOf(hour), time: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}` }
}

/** Uma lista colada: cada linha é um item, com o horário separado do nome quando houver. */
export function parseList(text: string): Pasted[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(BULLET, '').trim())
    .filter(Boolean)
    .map(readLine)
    .map((p) => ({ ...p, title: p.title.trim().slice(0, 60) }))
}
