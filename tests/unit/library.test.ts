import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { checkExercise, NAME_MAX, nameKey } from '../../src/features/catalog/domain/exercise'
import { defaultTarget, MUSCLE_IDS } from '../../src/shared/lib/muscles'
import { LIBRARY, SECTIONS } from '../../tools/library/exercises'
import { librarySql } from '../../tools/library/sql'

it('cerca de 150, sem nome repetido', () => {
  expect(LIBRARY.length).toBeGreaterThanOrEqual(140)
  expect(LIBRARY.length).toBeLessThanOrEqual(170)
  expect(new Set(LIBRARY.map((e) => nameKey(e.name))).size).toBe(LIBRARY.length)
})

it('a composição é a combinada', () => {
  expect(SECTIONS.map((s) => [s.name, s.exercises.length])).toEqual([
    ['Peito', 18],
    ['Costas', 24],
    ['Ombros', 18],
    ['Bíceps', 14],
    ['Tríceps', 14],
    ['Antebraço', 8],
    ['Core', 18],
    ['Pernas e glúteos', 30],
    ['Pescoço', 3],
    ['Cardio', 8],
  ])
  expect(SECTIONS.flatMap((s) => s.exercises)).toEqual(LIBRARY)
})

it('músculos válidos, sem dobrar papel, e principal onde há carga', () => {
  for (const e of LIBRARY) {
    const all = [...e.primary, ...(e.secondary ?? [])]
    for (const id of all) expect(MUSCLE_IDS, e.name).toContain(id)
    expect(new Set(all).size, e.name).toBe(all.length)
    if (e.measure !== 'time') expect(e.primary.length, e.name).toBeGreaterThan(0)
  }
})

it('todo exercício passaria pelo cadastro', () => {
  for (const e of LIBRARY) {
    expect(e.name.length, e.name).toBeLessThanOrEqual(NAME_MAX)
    const muscles = [...e.primary.map((muscle) => ({ muscle, role: 'principal' as const })), ...(e.secondary ?? []).map((muscle) => ({ muscle, role: 'auxiliar' as const }))]
    expect(checkExercise({ id: 'novo', name: e.name, measure: e.measure ?? 'reps', active: true, muscles, media: null, revision: null }, []), e.name).toBeNull()
  }
})

it('todo músculo tem exercício, e os com meta têm ao menos 2 como principal', () => {
  for (const id of MUSCLE_IDS) expect(LIBRARY.some((e) => e.primary.includes(id) || e.secondary?.includes(id)), id).toBe(true)
  for (const id of MUSCLE_IDS.filter((m) => defaultTarget(m))) expect(LIBRARY.filter((e) => e.primary.includes(id)).length, id).toBeGreaterThanOrEqual(2)
})

it('a migration está em dia com a lista (senão: node tools/build-library.ts)', () => {
  expect(readFileSync('supabase/migrations/0007_biblioteca.sql', 'utf8').replaceAll('\r\n', '\n')).toBe(librarySql(LIBRARY))
})
