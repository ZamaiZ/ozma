/** Treino, parte Músculos: a figura, os grupos e a folha de cada músculo. */
import { useCallback, useEffect, useRef, useState } from 'react'
import { FaExpand, FaLayerGroup, FaRotate } from 'react-icons/fa6'
import type { View } from '../../../shared/lib/body/types'
import { bestView, layered, turned } from '../../../shared/lib/body/views'
import { GROUPS, muscle as infoOf, musclesOf, type GroupId, type MuscleId } from '../../../shared/lib/muscles'
import { BodyFigure } from '../../../shared/ui/body/BodyFigure'
import type { BodyLoader } from '../../../shared/ui/body/images'
import { PHONE, useMedia } from '../../../shared/ui/useMedia'
import type { Exercise } from '../../catalog/domain/exercise'
import { MuscleSheet, type ExercisesState } from './MuscleSheet'
import './muscles.css'

/** No celular a folha cobre a parte de baixo: o músculo é centrado no que sobra da figura. */
const ABOVE_SHEET = 0.45

const count = (n: number) => (n === 1 ? '1 exercício' : `${n} exercícios`)

export function MusclesPage({ loadExercises, load }: { loadExercises: () => Promise<Exercise[]>; load?: BodyLoader }) {
  const [view, setView] = useState<View>('front-sup')
  const [group, setGroup] = useState<GroupId | null>(null)
  const [picked, setPicked] = useState<MuscleId | null>(null)
  /** A folha que está fechando continua mostrando o mesmo músculo. */
  const [shown, setShown] = useState<MuscleId | null>(null)
  const [exercises, setExercises] = useState<ExercisesState>({ status: 'loading' })
  const phone = useMedia(PHONE)
  const stage = useRef<HTMLDivElement>(null)

  const fetchExercises = useCallback(() => {
    setExercises({ status: 'loading' })
    loadExercises().then(
      (list) => setExercises({ status: 'ready', list }),
      () => setExercises({ status: 'error' }),
    )
  }, [loadExercises])
  useEffect(fetchExercises, [fetchExercises])

  const focus = picked ? [picked] : group ? musclesOf(group).map((m) => m.id) : []

  function reset() {
    setGroup(null)
    setPicked(null)
    setView('front-sup')
  }

  function chooseGroup(id: GroupId) {
    if (id === group) return setGroup(null)
    setGroup(id)
    setView(bestView(musclesOf(id).map((m) => m.id)))
  }

  /** Vindo da figura, a vista fica; vindo da lista, vira para onde o músculo aparece. */
  function choose(id: MuscleId, fromList: boolean) {
    setGroup(infoOf(id).group)
    setPicked(id)
    setShown(id)
    if (fromList) setView(bestView([id]))
    if (!phone) return
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    stage.current?.scrollIntoView?.({ block: 'start', behavior: calm ? 'auto' : 'smooth' })
  }

  const mainCount = (id: MuscleId) =>
    exercises.status === 'ready' ? exercises.list.filter((e) => e.active && e.muscles.some((l) => l.muscle === id && l.role === 'principal')).length : null

  const side = view.startsWith('front') ? 'Frente' : 'Costas'
  const label = view.endsWith('deep') ? `${side} · profunda` : side

  return (
    <div className="muscles">
      <header className="page-head">
        <h1>Músculos</h1>
      </header>

      <section className="muscle-figure">
        <div className="muscle-stage" ref={stage}>
          <BodyFigure
            view={view}
            highlight={focus}
            frame={focus}
            visibleRatio={picked && phone ? ABOVE_SHEET : 1}
            label={`Corpo humano, ${label.toLowerCase()}`}
            onPick={(id) => id && choose(id, false)}
            load={load}
          />
          <span className="muscle-view">{label}</span>
        </div>
        <div className="muscle-tools">
          <button type="button" className="btn btn-ghost btn-sm" onClick={reset}>
            <FaExpand aria-hidden="true" />
            Corpo todo
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setView(turned(view))}>
            <FaRotate aria-hidden="true" />
            Virar
          </button>
          <button type="button" className="btn btn-ghost btn-sm" aria-pressed={view.endsWith('deep')} onClick={() => setView(layered(view))}>
            <FaLayerGroup aria-hidden="true" />
            Camada
          </button>
        </div>
      </section>

      <div className="muscle-side">
        <div className="pills" role="group" aria-label="Grupos musculares">
          {GROUPS.map((g) => (
            <button key={g.id} type="button" className="pill" aria-pressed={g.id === group} onClick={() => chooseGroup(g.id)}>
              {g.name}
            </button>
          ))}
        </div>

        <section className="card">
          {group ? (
            <ul className="muscle-list">
              {musclesOf(group).map((m) => {
                const total = mainCount(m.id)
                return (
                  <li key={m.id}>
                    <button type="button" onClick={() => choose(m.id, true)}>
                      <span className="muscle-name">{m.name}</span>
                      {total !== null && <span className="muted">{count(total)}</span>}
                    </button>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="muted">A figura se acende quando você concluir séries. Toque num grupo ou num músculo para conhecer.</p>
          )}
        </section>
      </div>

      {shown && <MuscleSheet muscle={shown} open={picked !== null} onClose={() => setPicked(null)} exercises={exercises} onRetry={fetchExercises} load={load} />}
    </div>
  )
}
