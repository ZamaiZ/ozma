import { expect, it } from 'vitest'
import { dateToISO, isoToDate, maskDate, maskHeight } from '../../src/shared/lib/mask'

it('a altura ganha a vírgula sozinha', () => {
  expect(['', '1', '17', '173', '1,73', '1.73', '17345', 'a1b7c3'].map(maskHeight)).toEqual(['', '1', '1,7', '1,73', '1,73', '1,73', '1,73', '1,73'])
})

it('a data ganha as barras sozinha, e apagar não trava numa barra', () => {
  expect(['', '3', '31', '311', '3112', '31121990', '31/12/199099', '31/'].map(maskDate)).toEqual(['', '3', '31', '31/1', '31/12', '31/12/1990', '31/12/1990', '31'])
})

it('só vira ISO a data que existe', () => {
  expect(dateToISO('31/12/1990')).toBe('1990-12-31')
  expect(dateToISO('29/02/2004')).toBe('2004-02-29')
  expect(['31/02/1990', '29/02/2001', '00/01/1990', '01/13/1990', '1/1/1990', '31/12', ''].map(dateToISO)).toEqual([null, null, null, null, null, null, null])
})

it('o que veio do banco volta como se digita', () => {
  expect(isoToDate('1990-03-10')).toBe('10/03/1990')
  expect(isoToDate(null)).toBe('')
})
