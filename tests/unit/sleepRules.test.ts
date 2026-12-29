import { expect, it } from 'vitest'
import { checkNight, currentNight, formatSlept, isExpired, latestAt, mainAction, minutesSlept, nightDate, nightTimes } from '../../src/features/day/domain/sleep'
import { localInstant, localTime } from '../../src/shared/lib/day'

const night = (sleptAt: string, wokeAt: string | null = null) => ({ id: '1', sleptAt, wokeAt })
/** 07:00 em São Paulo. */
const morning = new Date('2026-12-28T10:00:00Z')

it('hora e instante no fuso do app', () => {
  expect(localTime(new Date('2026-12-28T03:05:00Z'))).toBe('00:05')
  expect(localInstant('2026-12-28', '00:05').toISOString()).toBe('2026-12-28T03:05:00.000Z')
  // fuso com horário de verão: o deslocamento vem do Intl, não é fixo
  expect(localInstant('2026-07-01', '12:00', 'Europe/Lisbon').toISOString()).toBe('2026-07-01T11:00:00.000Z')
})

it('a noite pertence à data em que se acorda', () => {
  expect(nightDate(night('2026-12-27T22:00:00Z', '2026-12-28T02:30:00Z'))).toBe('2026-12-27')
  expect(nightDate(night('2026-12-27T22:00:00Z'))).toBeNull()
})

it('hora de dormir maior que a de acordar é do dia anterior', () => {
  expect(nightTimes('2026-12-28', '21:12', '05:05')).toEqual({ sleptAt: '2026-12-28T00:12:00.000Z', wokeAt: '2026-12-28T08:05:00.000Z' })
  expect(nightTimes('2026-12-28', '01:00', '07:00')).toEqual({ sleptAt: '2026-12-28T04:00:00.000Z', wokeAt: '2026-12-28T10:00:00.000Z' })
})

it('conta e escreve as horas dormidas', () => {
  expect(minutesSlept(night('2026-12-28T00:12:00Z', '2026-12-28T08:05:00Z'))).toBe(473)
  expect(minutesSlept(night('2026-12-28T00:12:00Z'))).toBeNull()
  expect([formatSlept(473), formatSlept(480), formatSlept(425)]).toEqual(['7 h 53', '8 h', '7 h 05'])
})

it('a hora mais recente que não é futura', () => {
  expect(latestAt('23:00', morning)).toBe('2026-12-28T02:00:00.000Z')
  expect(latestAt('06:00', morning)).toBe('2026-12-28T09:00:00.000Z')
})

it('recusa noite impossível ou no futuro', () => {
  const same = nightTimes('2026-12-28', '07:00', '07:00')
  expect(checkNight(same.sleptAt, same.wokeAt, morning)).toBe('Uma noite dura de 1 minuto a 18 horas.')
  const later = nightTimes('2026-12-28', '21:00', '23:00')
  expect(checkNight(later.sleptAt, later.wokeAt, morning)).toBe('Essa hora ainda não chegou.')
  const fine = nightTimes('2026-12-28', '21:00', '05:00')
  expect(checkNight(fine.sleptAt, fine.wokeAt, morning)).toBeNull()
})

it('"Fui dormir" vence depois de 18 horas', () => {
  expect(isExpired(night('2026-12-27T16:00:00Z'), morning)).toBe(false)
  expect(isExpired(night('2026-12-27T15:59:00Z'), morning)).toBe(true)
})

it('o botão principal segue a hora e o que já foi registrado', () => {
  const done = night('2026-12-28T00:00:00Z', '2026-12-28T08:00:00Z')
  expect(mainAction(null, null, morning)).toBe('wake')
  expect(mainAction(null, null, new Date('2026-12-28T18:00:00Z'))).toBe('sleep') // 15:00
  expect(mainAction(null, null, new Date('2026-12-28T06:59:00Z'))).toBe('sleep') // 03:59
  expect(mainAction(null, done, morning)).toBe('sleep')
  expect(mainAction(night('2026-12-29T00:00:00Z'), null, new Date('2026-12-29T01:00:00Z'))).toBe('wake')
})

it('a noite de agora vem antes da do dia do app', () => {
  const n28 = night('2026-12-28T00:00:00Z', '2026-12-28T08:00:00Z')
  const n29 = night('2026-12-29T03:00:00Z', '2026-12-29T03:50:00Z')
  const oneAm = new Date('2026-12-29T04:00:00Z') // 29/12, 01:00: o app ainda está no dia 28
  expect(currentNight([n28, n29], '2026-12-28', oneAm)).toBe(n29)
  expect(currentNight([n28], '2026-12-28', oneAm)).toBe(n28)
  expect(currentNight([], '2026-12-28', oneAm)).toBeNull()
})
