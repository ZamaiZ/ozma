/** O que o editor e o cadastro em lote têm em comum. */
import { CatalogError } from '../application/ports'
import type { Measure } from '../domain/exercise'

export const MEASURES: { value: Measure; label: string }[] = [
  { value: 'reps', label: 'Carga e repetições' },
  { value: 'time', label: 'Tempo' },
]

export const messageOf = (error: unknown) => (error instanceof CatalogError ? error.message : 'Não foi possível salvar. Confira a conexão e tente de novo.')
