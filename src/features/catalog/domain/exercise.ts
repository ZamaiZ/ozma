/** Exercícios do catálogo: regras de nome, músculos, mídia, busca e histórico. */
import { muscle as infoOf, type GroupId, type MuscleId, type MuscleLink, type Role } from '../../../shared/lib/muscles'

/** `reps`: carga e repetições; `time`: tempo, com distância opcional. */
export type Measure = 'reps' | 'time'

export type Media = { kind: 'image' | 'video'; path: string; thumbPath: string; mime: string; bytes: number }

export type Exercise = {
  id: string
  name: string
  measure: Measure
  active: boolean
  muscles: MuscleLink[]
  media: Media | null
  revision: number
  createdAt: string
}

/** O que a tela manda salvar; `revision: null` é um exercício novo. */
export type ExerciseDraft = Omit<Exercise, 'revision' | 'createdAt'> & { revision: number | null }

export const NAME_MAX = 80
export const BATCH_MAX = 25

/** Mensagens que o banco também pode devolver. */
export const DUPLICATE = 'Já existe um exercício com esse nome.'
export const NEEDS_PRINCIPAL = 'Escolha ao menos um músculo principal.'
export const TOO_MANY = `São no máximo ${BATCH_MAX} por vez.`

export const cleanName = (name: string): string => name.replace(/\s+/g, ' ').trim()

/** Para comparar nomes: sem caixa, sem acento e com um espaço só. */
export const nameKey = (name: string): string => cleanName(name).normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

export function checkExercise(draft: ExerciseDraft, others: readonly { id: string; name: string }[]): string | null {
  const name = cleanName(draft.name)
  if (!name) return 'Dê um nome ao exercício.'
  if (name.length > NAME_MAX) return `O nome vai até ${NAME_MAX} caracteres.`
  const key = nameKey(name)
  if (others.some((other) => other.id !== draft.id && nameKey(other.name) === key)) return DUPLICATE
  if (draft.measure === 'reps' && !draft.muscles.some((link) => link.role === 'principal')) return NEEDS_PRINCIPAL
  return null
}

export function checkBatch(drafts: readonly ExerciseDraft[], others: readonly { id: string; name: string }[]): string | null {
  if (drafts.length > BATCH_MAX) return TOO_MANY
  for (const [i, draft] of drafts.entries()) {
    const problem = checkExercise(draft, [...others, ...drafts.slice(0, i)])
    if (problem) return problem
  }
  return null
}

const IMAGE = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
const VIDEO = ['video/mp4', 'video/webm']

export function checkMedia({ type, size }: { type: string; size: number }): { kind: 'image' | 'video' } | { problem: string } {
  if (IMAGE.includes(type)) return size <= 10_485_760 ? { kind: 'image' } : { problem: 'A imagem vai até 10 MB.' }
  if (VIDEO.includes(type)) return size <= 52_428_800 ? { kind: 'video' } : { problem: 'O vídeo vai até 50 MB.' }
  return { problem: 'Envie JPG, PNG, WebP, GIF, MP4 ou WebM.' }
}

/** Uma lista colada vira nomes: sem marcador, sem linha vazia e sem repetição. */
export function parseNames(text: string): string[] {
  const names = new Map<string, string>()
  for (const line of text.split('\n')) {
    const name = cleanName(line.replace(/^\s*(?:[-*•–]\s*|\d+[.)]\s+)/, ''))
    if (name && !names.has(nameKey(name))) names.set(nameKey(name), name)
  }
  return [...names.values()]
}

export type Filter = {
  text: string
  group: GroupId | null
  muscle: MuscleId | null
  status: 'active' | 'inactive' | 'all'
  sort: 'name' | 'recent'
}

const byName = (a: Exercise, b: Exercise) => a.name.localeCompare(b.name, 'pt-BR')

/** Grupo e músculo filtram pelos principais do exercício. */
export function search(list: readonly Exercise[], filter: Filter, page: number, size = 24): { items: Exercise[]; total: number; pages: number; page: number } {
  const text = nameKey(filter.text)
  const found = list.filter((exercise) => {
    if (filter.status !== 'all' && exercise.active !== (filter.status === 'active')) return false
    if (text && !nameKey(exercise.name).includes(text)) return false
    const main = exercise.muscles.filter((link) => link.role === 'principal')
    if (filter.group && !main.some((link) => infoOf(link.muscle).group === filter.group)) return false
    return !filter.muscle || main.some((link) => link.muscle === filter.muscle)
  })
  found.sort(filter.sort === 'recent' ? (a, b) => b.createdAt.localeCompare(a.createdAt) || byName(a, b) : byName)
  const pages = Math.max(1, Math.ceil(found.length / size))
  const at = Math.min(Math.max(1, page), pages)
  return { items: found.slice((at - 1) * size, at * size), total: found.length, pages, page: at }
}

/** Exercícios ativos que trabalham o músculo: os que o têm como principal vêm antes. */
export function suggestionsFor(list: readonly Exercise[], muscle: MuscleId, limit = 5): { exercise: Exercise; role: Role }[] {
  return list
    .filter((exercise) => exercise.active)
    .flatMap((exercise) => {
      const link = exercise.muscles.find((l) => l.muscle === muscle)
      return link ? [{ exercise, role: link.role }] : []
    })
    .sort((a, b) => Number(b.role === 'principal') - Number(a.role === 'principal') || byName(a.exercise, b.exercise))
    .slice(0, limit)
}

export type HistoryEntry = { at: string; action: 'create' | 'update' | 'delete'; before: ExerciseDraft | null; after: ExerciseDraft | null }

const muscleKey = (links: readonly MuscleLink[]) => links.map((l) => `${l.muscle}:${l.role}`).sort().join()

export function describeChange({ action, before, after }: HistoryEntry): string {
  if (action === 'create') return 'Criado'
  if (action === 'delete' || !before || !after) return 'Excluído'
  const changed = [
    before.name !== after.name && 'nome',
    before.measure !== after.measure && 'medida',
    muscleKey(before.muscles) !== muscleKey(after.muscles) && 'músculos',
    before.media?.path !== after.media?.path && 'mídia',
    before.active !== after.active && 'situação',
  ].filter(Boolean)
  return changed.length ? `Mudou: ${changed.join(', ')}` : 'Salvo sem mudanças'
}
