/** Catálogo de exercícios: busca, filtros, grade ou tabela. Só o admin chega aqui. */
import { useEffect, useState } from 'react'
import { FaListUl, FaPlus } from 'react-icons/fa6'
import { localDay } from '../../../shared/lib/day'
import { GROUPS, MUSCLES, muscle as infoOf, type GroupId, type MuscleId } from '../../../shared/lib/muscles'
import type { BodyLoader } from '../../../shared/ui/body/images'
import { Segmented } from '../../../shared/ui/Segmented'
import { PHONE, useMedia } from '../../../shared/ui/useMedia'
import type { CatalogService } from '../application/catalogService'
import { BatchSheet } from './BatchSheet'
import { search, type Exercise, type Filter } from '../domain/exercise'
import { ExerciseCard, mainMuscles } from './ExerciseCard'
import { ExerciseEditor } from './ExerciseEditor'
import { useCatalog, useThumbUrls } from './useCatalog'
import './catalog.css'

/** A limpeza dos arquivos sem dono roda no máximo uma vez por dia neste aparelho. */
const CLEANED = 'ozma.catalogo.limpeza'

const START: Filter = { text: '', group: null, muscle: null, status: 'active', sort: 'name' }

const STATUS: { value: Filter['status']; label: string }[] = [
  { value: 'active', label: 'Ativos' },
  { value: 'inactive', label: 'Inativos' },
  { value: 'all', label: 'Todos' },
]
const SORT: { value: Filter['sort']; label: string }[] = [
  { value: 'name', label: 'Nome' },
  { value: 'recent', label: 'Recentes' },
]
const SHAPE: { value: 'grid' | 'table'; label: string }[] = [
  { value: 'grid', label: 'Grade' },
  { value: 'table', label: 'Tabela' },
]

export function CatalogPage({ service, load }: { service: CatalogService; load?: BodyLoader }) {
  const catalog = useCatalog(service)
  const [filter, setFilter] = useState(START)
  const [page, setPage] = useState(1)
  const [shape, setShape] = useState<'grid' | 'table'>('grid')
  /** `visit` troca a cada abertura, para o editor nascer limpo. */
  const [editing, setEditing] = useState<{ visit: number; exercise: Exercise | null; open: boolean } | null>(null)
  const [batch, setBatch] = useState<{ visit: number; open: boolean } | null>(null)
  const phone = useMedia(PHONE)

  useEffect(() => {
    const today = localDay(new Date())
    try {
      if (localStorage.getItem(CLEANED) === today) return
      localStorage.setItem(CLEANED, today)
    } catch {
      return
    }
    // é faxina: se falhar, fica para amanhã
    service.cleanup().catch(() => {})
  }, [service])
  const table = !phone && shape === 'table'

  const found = search(catalog.list, filter, page)
  const urls = useThumbUrls(service, table ? [] : found.items.flatMap((e) => (e.media ? [e.media.thumbPath] : [])))

  // mudou o filtro, volta ao começo
  const change = (patch: Partial<Filter>) => {
    setFilter((now) => ({ ...now, ...patch }))
    setPage(1)
  }
  const open = (exercise: Exercise | null) => setEditing((now) => ({ visit: (now?.visit ?? 0) + 1, exercise, open: true }))
  const close = () => setEditing((now) => now && { ...now, open: false })

  return (
    <div className="catalog">
      <header className="page-head">
        <h1>Catálogo</h1>
        {catalog.status === 'ready' && <p className="muted">{catalog.list.length === 1 ? '1 exercício' : `${catalog.list.length} exercícios`}</p>}
      </header>

      <div className="catalog-actions">
        <button type="button" className="btn btn-primary" onClick={() => open(null)}>
          <FaPlus aria-hidden="true" />
          Novo exercício
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => setBatch((now) => ({ visit: (now?.visit ?? 0) + 1, open: true }))}>
          <FaListUl aria-hidden="true" />
          Em lote
        </button>
      </div>

      <div className="catalog-filters">
        <label className="field catalog-search">
          <input type="search" aria-label="Buscar exercício" placeholder="Buscar exercício" value={filter.text} onChange={(e) => change({ text: e.target.value })} />
        </label>
        <div className="pills" role="group" aria-label="Grupo muscular">
          {GROUPS.map((g) => (
            <button key={g.id} type="button" className="pill" aria-pressed={filter.group === g.id} onClick={() => change({ group: filter.group === g.id ? null : (g.id as GroupId), muscle: null })}>
              {g.name}
            </button>
          ))}
        </div>
        <label className="field">
          <span>Músculo</span>
          <select value={filter.muscle ?? ''} onChange={(e) => change({ muscle: (e.target.value || null) as MuscleId | null })}>
            <option value="">Todos os músculos</option>
            {MUSCLES.filter((m) => !filter.group || infoOf(m.id).group === filter.group).map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </label>
        <div className="catalog-switches">
          <Segmented label="Situação" options={STATUS} value={filter.status} onChange={(status) => change({ status })} />
          <Segmented label="Ordenar" options={SORT} value={filter.sort} onChange={(sort) => change({ sort })} />
          {!phone && <Segmented label="Visão" options={SHAPE} value={shape} onChange={setShape} />}
        </div>
      </div>

      {catalog.status === 'loading' && (
        <p className="loading" role="status">
          Carregando…
        </p>
      )}
      {catalog.status === 'error' && (
        <section className="card empty" role="alert">
          <p>Não foi possível carregar o catálogo.</p>
          <button type="button" className="btn btn-ghost" onClick={catalog.reload}>
            Tentar de novo
          </button>
        </section>
      )}
      {catalog.status === 'ready' && !found.total && (
        <section className="card empty">
          <p className="muted">Nenhum exercício com esse filtro.</p>
        </section>
      )}

      {table && found.total > 0 ? (
        <div className="catalog-table dense">
          <table>
            <thead>
              <tr>
                <th>Nome</th>
                <th>Medida</th>
                <th>Principais</th>
                <th>Situação</th>
              </tr>
            </thead>
            <tbody>
              {found.items.map((exercise) => (
                <tr key={exercise.id}>
                  <td>
                    <button type="button" onClick={() => open(exercise)}>
                      {exercise.name}
                    </button>
                  </td>
                  <td>{exercise.measure === 'time' ? 'Tempo' : 'Carga e repetições'}</td>
                  <td>{mainMuscles(exercise) || '—'}</td>
                  <td>{exercise.active ? 'Ativo' : 'Inativo'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="catalog-grid">
          {found.items.map((exercise) => (
            <ExerciseCard key={exercise.id} exercise={exercise} url={exercise.media ? urls[exercise.media.thumbPath] : undefined} onOpen={() => open(exercise)} load={load} />
          ))}
        </div>
      )}

      {found.pages > 1 && (
        <nav className="catalog-pages" aria-label="Páginas">
          <button type="button" className="btn btn-ghost btn-sm" disabled={found.page === 1} onClick={() => setPage(found.page - 1)}>
            Anterior
          </button>
          <span className="muted">
            Página {found.page} de {found.pages}
          </span>
          <button type="button" className="btn btn-ghost btn-sm" disabled={found.page === found.pages} onClick={() => setPage(found.page + 1)}>
            Próxima
          </button>
        </nav>
      )}

      {batch && (
        <BatchSheet
          key={`lote-${batch.visit}`}
          open={batch.open}
          service={service}
          others={catalog.list}
          onClose={() => setBatch((now) => now && { ...now, open: false })}
          onSaved={() => {
            setBatch((now) => now && { ...now, open: false })
            catalog.reload()
          }}
        />
      )}

      {editing && (
        <ExerciseEditor
          key={`editor-${editing.visit}`}
          open={editing.open}
          service={service}
          exercise={editing.exercise}
          others={catalog.list}
          load={load}
          onClose={close}
          onSaved={() => {
            // o "Desfazer" de um editor já fechado não pode fechar o que foi aberto depois
            const mine = editing.visit
            setEditing((now) => (now && now.visit === mine ? { ...now, open: false } : now))
            catalog.reload()
          }}
        />
      )}
    </div>
  )
}
