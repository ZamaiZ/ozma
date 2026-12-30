/** Treino, parte Músculos: a figura, os grupos e a folha de cada músculo. */
import { useCallback, useEffect, useRef, useState } from 'react'
import { FaExpand, FaLayerGroup, FaRotate } from 'react-icons/fa6'
import type { Finish, View } from '../../../shared/lib/body/types'
import { bestView, layered, turned } from '../../../shared/lib/body/views'
import type { Facing, Move } from '../../../shared/lib/body3d/types'
import { GROUPS, muscle as infoOf, musclesOf, type GroupId, type MuscleId } from '../../../shared/lib/muscles'
import type { BodyLoader } from '../../../shared/ui/body/images'
import { BodyStage } from '../../../shared/ui/body3d/BodyStage'
import type { Engine } from '../../../shared/ui/body3d/engine'
import { useFinish } from '../../../shared/ui/body3d/finish'
import { Segmented } from '../../../shared/ui/Segmented'
import { PHONE, useMedia } from '../../../shared/ui/useMedia'
import type { Exercise } from '../../catalog/domain/exercise'
import { MuscleSheet, type ExercisesState } from './MuscleSheet'
import './muscles.css'

/** No celular a folha cobre a parte de baixo: o músculo é centrado no que sobra da figura. */
const ABOVE_SHEET = 0.45

const count = (n: number) => (n === 1 ? '1 exercício' : `${n} exercícios`)

const FINISHES: { value: Finish; label: string }[] = [
  { value: 'natural', label: 'Natural' },
  { value: 'neutra', label: 'Neutra' },
]

type Props = { loadExercises: () => Promise<Exercise[]>; load?: BodyLoader; engine?: Engine }

export function MusclesPage({ loadExercises, load, engine }: Props) {
  const [view, setView] = useState<View>('front-sup')
  const [move, setMove] = useState<Move>({ n: 0, kind: 'frame' })
  /** Girada até o lado: só acontece no 3D. */
  const [sideways, setSideways] = useState(false)
  const [finish, setFinish] = useFinish()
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

  /** Pede um movimento à câmera. Quem vai a um lado desfaz o selo "Lado". */
  function go(kind: Move['kind']) {
    setMove((now) => ({ n: now.n + 1, kind }))
    if (kind !== 'recenter') setSideways(false)
  }

  /** O dedo girou a figura: a vista acompanha o lado que ficou de frente. */
  function face(facing: Facing) {
    setSideways(facing === 'side')
    if (facing !== 'side') setView((now) => (now.startsWith(facing) ? now : turned(now)))
  }

  function reset() {
    setGroup(null)
    setPicked(null)
    setView('front-sup')
    go('frame')
  }

  function chooseGroup(id: GroupId) {
    if (id === group) {
      setGroup(null)
      return go('recenter')
    }
    setGroup(id)
    setView(bestView(musclesOf(id).map((m) => m.id)))
    go('frame')
  }

  /** Vindo da figura, a vista fica; vindo da lista, vira para onde o músculo aparece. */
  function choose(id: MuscleId, fromList: boolean) {
    setGroup(infoOf(id).group)
    setPicked(id)
    setShown(id)
    if (fromList) setView(bestView([id]))
    go(fromList ? 'frame' : 'recenter')
    if (!phone) return
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    stage.current?.scrollIntoView?.({ block: 'start', behavior: calm ? 'auto' : 'smooth' })
  }

  const mainCount = (id: MuscleId) =>
    exercises.status === 'ready' ? exercises.list.filter((e) => e.active && e.muscles.some((l) => l.muscle === id && l.role === 'principal')).length : null

  const side = sideways ? 'Lado' : view.startsWith('front') ? 'Frente' : 'Costas'
  const label = view.endsWith('deep') ? `${side} · profunda` : side

  return (
    <div className="muscles">
      <header className="page-head">
        <h1>Músculos</h1>
      </header>

      <section className="muscle-figure">
        <div className="muscle-stage" ref={stage}>
          <BodyStage
            view={view}
            finish={finish}
            highlight={focus}
            frame={focus}
            visibleRatio={picked && phone ? ABOVE_SHEET : 1}
            move={move}
            label={`Corpo humano, ${label.toLowerCase()}`}
            onPick={(id) => id && choose(id, false)}
            onFacing={face}
            load={load}
            engine={engine}
          />
          <span className="muscle-view">{label}</span>
        </div>
        <div className="muscle-tools">
          <button type="button" className="btn btn-ghost btn-sm" onClick={reset}>
            <FaExpand aria-hidden="true" />
            Corpo todo
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => {
              setView(turned(view))
              go('turn')
            }}
          >
            <FaRotate aria-hidden="true" />
            Virar
          </button>
          <button type="button" className="btn btn-ghost btn-sm" aria-pressed={view.endsWith('deep')} onClick={() => setView(layered(view))}>
            <FaLayerGroup aria-hidden="true" />
            Camada
          </button>
        </div>
        <div className="muscle-finish">
          <Segmented label="Cores da figura" options={FINISHES} value={finish} onChange={setFinish} />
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

      {shown && (
        <MuscleSheet
          muscle={shown}
          open={picked !== null}
          onClose={() => {
            setPicked(null)
            go('recenter')
          }}
          exercises={exercises}
          onRetry={fetchExercises}
          load={load}
        />
      )}
    </div>
  )
}
