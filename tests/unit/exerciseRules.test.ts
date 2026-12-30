// @vitest-environment node
import { expect, it } from 'vitest'
import { checkBatch, checkExercise, checkMedia, describeChange, parseNames, search, suggestionsFor, type Filter } from '../../src/features/catalog/domain/exercise'
import { draft, exercise } from './catalogFakes'

it('nome igual com outra caixa, acento ou espaço é recusado', () => {
  const others = [{ id: 'x', name: 'Rosca Direta' }]
  for (const name of ['rosca direta', '  Rosca   Direta ', 'Rósca Direta']) expect(checkExercise(draft({ name }), others)).toBe('Já existe um exercício com esse nome.')
  expect(checkExercise(draft({ id: 'x', name: 'Rosca Direta' }), others)).toBeNull()
})

it('nome vazio ou longo demais', () => {
  expect(checkExercise(draft({ name: '   ' }), [])).toBe('Dê um nome ao exercício.')
  expect(checkExercise(draft({ name: 'x'.repeat(81) }), [])).toBe('O nome vai até 80 caracteres.')
  expect(checkExercise(draft({ name: 'x'.repeat(80) }), [])).toBeNull()
})

it('carga exige principal; tempo não', () => {
  expect(checkExercise(draft({ muscles: [] }), [])).toBe('Escolha ao menos um músculo principal.')
  expect(checkExercise(draft({ muscles: [{ muscle: 'braquial', role: 'auxiliar' }] }), [])).toBe('Escolha ao menos um músculo principal.')
  expect(checkExercise(draft({ muscles: [], measure: 'time' }), [])).toBeNull()
})

it('lote: nomes repetidos entre si e mais de 25', () => {
  expect(checkBatch([draft({ id: 'a' }), draft({ id: 'b' })], [])).toBe('Já existe um exercício com esse nome.')
  expect(checkBatch(Array.from({ length: 26 }, (_, i) => draft({ id: `${i}`, name: `E${i}` })), [])).toBe('São no máximo 25 por vez.')
  expect(checkBatch(Array.from({ length: 25 }, (_, i) => draft({ id: `${i}`, name: `E${i}` })), [])).toBeNull()
})

it('mídia por tipo e tamanho', () => {
  expect(checkMedia({ type: 'image/gif', size: 10_485_760 })).toEqual({ kind: 'image' })
  expect(checkMedia({ type: 'image/png', size: 10_485_761 })).toEqual({ problem: 'A imagem vai até 10 MB.' })
  expect(checkMedia({ type: 'video/webm', size: 52_428_800 })).toEqual({ kind: 'video' })
  expect(checkMedia({ type: 'video/mp4', size: 52_428_801 })).toEqual({ problem: 'O vídeo vai até 50 MB.' })
  expect(checkMedia({ type: 'image/heic', size: 1 })).toEqual({ problem: 'Envie JPG, PNG, WebP, GIF, MP4 ou WebM.' })
})

it('lista colada vira nomes sem marcador nem repetição', () => {
  expect(parseNames('- Supino reto\n2) supino  reto\n\n• Remada')).toEqual(['Supino reto', 'Remada'])
  expect(parseNames('21s de rosca\r\n3. Elevação lateral')).toEqual(['21s de rosca', 'Elevação lateral'])
})

it('diz o que mudou', () => {
  expect(describeChange({ at: '', action: 'update', before: draft(), after: draft({ name: 'Supino', active: false }) })).toBe('Mudou: nome, situação')
  const media = { kind: 'image' as const, path: 'a.jpg', thumbPath: 'a-thumb.webp', mime: 'image/jpeg', bytes: 1 }
  expect(describeChange({ at: '', action: 'update', before: draft(), after: draft({ measure: 'time', muscles: [], media }) })).toBe('Mudou: medida, músculos, mídia')
  expect(describeChange({ at: '', action: 'update', before: draft(), after: draft() })).toBe('Salvo sem mudanças')
  expect(describeChange({ at: '', action: 'create', before: null, after: draft() })).toBe('Criado')
  expect(describeChange({ at: '', action: 'delete', before: draft(), after: null })).toBe('Excluído')
})

it('busca, filtra e pagina', () => {
  const list = [
    ...Array.from({ length: 30 }, (_, i) => exercise({ id: `${i}`, name: `Supino ${String(i).padStart(2, '0')}` })),
    exercise({ id: 'r', name: 'Remada', active: false, createdAt: '2026-12-30T12:00:00Z', muscles: [{ muscle: 'latissimo', role: 'principal' }, { muscle: 'biceps_longa', role: 'auxiliar' }] }),
  ]
  const all: Filter = { text: '', group: null, muscle: null, status: 'active', sort: 'name' }
  expect(search(list, all, 1)).toMatchObject({ total: 30, pages: 2, page: 1 })
  expect(search(list, all, 1).items).toHaveLength(24)
  expect(search(list, all, 2).items).toHaveLength(6)
  expect(search(list, { ...all, text: 'SUPINO 07' }, 1).total).toBe(1)
  expect(search(list, { ...all, group: 'costas', status: 'all' }, 1).items.map((e) => e.name)).toEqual(['Remada'])
  // grupo e músculo filtram pelos principais
  expect(search(list, { ...all, group: 'biceps', status: 'all' }, 1).total).toBe(0)
  expect(search(list, { ...all, muscle: 'latissimo', status: 'all' }, 1).total).toBe(1)
  expect(search(list, { ...all, status: 'all', sort: 'recent' }, 1).items[0].name).toBe('Remada')
  expect(search(list, { ...all, status: 'inactive' }, 9).page).toBe(1)
  expect(search([], all, 1)).toEqual({ items: [], total: 0, pages: 1, page: 1 })
})

it('sugestões: principal antes, só ativos', () => {
  const list = [
    exercise({ id: '1', name: 'A', muscles: [{ muscle: 'latissimo', role: 'auxiliar' }] }),
    exercise({ id: '2', name: 'B', muscles: [{ muscle: 'latissimo', role: 'principal' }] }),
    exercise({ id: '3', name: 'C', active: false, muscles: [{ muscle: 'latissimo', role: 'principal' }] }),
  ]
  expect(suggestionsFor(list, 'latissimo').map((s) => [s.exercise.name, s.role])).toEqual([['B', 'principal'], ['A', 'auxiliar']])
  expect(suggestionsFor(list, 'latissimo', 1)).toHaveLength(1)
})
