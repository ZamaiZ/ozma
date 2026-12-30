/** A folha de um músculo: a meta, a situação da semana e com que começar. */
import { GROUPS, defaultTarget, muscle as infoOf, type MuscleId } from '../../../shared/lib/muscles'
import { Overlay } from '../../../shared/overlay/Overlay'
import { BodyThumb } from '../../../shared/ui/body/BodyThumb'
import type { BodyLoader } from '../../../shared/ui/body/images'
import { suggestionsFor, type Exercise } from '../../catalog/domain/exercise'

export type ExercisesState = { status: 'loading' } | { status: 'error' } | { status: 'ready'; list: Exercise[] }

type Props = {
  muscle: MuscleId
  open: boolean
  onClose: () => void
  exercises: ExercisesState
  onRetry: () => void
  load?: BodyLoader
}

export function MuscleSheet({ muscle, open, onClose, exercises, onRetry, load }: Props) {
  const { name, group } = infoOf(muscle)
  const target = defaultTarget(muscle)
  const goal = target ? `meta ${target.min} a ${target.max}` : 'sem meta'

  return (
    <Overlay open={open} onClose={onClose} title={name} subtitle={GROUPS.find((g) => g.id === group)!.name} variant="drawer" backdrop="clear">
      <div className="muscle-sheet">
        <div className="muscle-week">
          {/* sem treino registrado ainda, o anel fica em zero */}
          <svg viewBox="0 0 64 64" width="64" height="64" aria-hidden="true">
            <circle cx="32" cy="32" r="27" />
          </svg>
          <p>
            <strong>0</strong> séries por semana <span className="muted">· {goal}</span>
          </p>
        </div>
        <p className="muted">Sem estímulo nesta semana.</p>

        <h3>Exercícios para começar</h3>
        <Suggestions muscle={muscle} exercises={exercises} onRetry={onRetry} load={load} />
      </div>
    </Overlay>
  )
}

function Suggestions({ muscle, exercises, onRetry, load }: Pick<Props, 'muscle' | 'exercises' | 'onRetry' | 'load'>) {
  if (exercises.status === 'loading')
    return (
      <p className="muted" role="status">
        Carregando…
      </p>
    )
  if (exercises.status === 'error')
    return (
      <div className="muscle-error" role="alert">
        <p>Não foi possível carregar os exercícios.</p>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onRetry}>
          Tentar de novo
        </button>
      </div>
    )
  const found = suggestionsFor(exercises.list, muscle)
  if (!found.length) return <p className="muted">Nenhum exercício do catálogo trabalha este músculo ainda.</p>
  return (
    <ul className="muscle-suggestions">
      {found.map(({ exercise, role }) => (
        <li key={exercise.id}>
          <span className="muscle-thumb">
            <BodyThumb links={exercise.muscles} label={`Músculos de ${exercise.name}`} load={load} />
          </span>
          <span>
            <b>{exercise.name}</b>
            <small className="muted">{role}</small>
          </span>
        </li>
      ))}
    </ul>
  )
}
