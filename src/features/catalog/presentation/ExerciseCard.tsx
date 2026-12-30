import { muscle as infoOf } from '../../../shared/lib/muscles'
import { BodyThumb } from '../../../shared/ui/body/BodyThumb'
import type { BodyLoader } from '../../../shared/ui/body/images'
import type { Exercise } from '../domain/exercise'

/** Os músculos principais, por extenso. */
export const mainMuscles = (exercise: Exercise) => exercise.muscles.filter((l) => l.role === 'principal').map((l) => infoOf(l.muscle).name).join(', ')

type Props = { exercise: Exercise; url?: string; onOpen: () => void; load?: BodyLoader }

export function ExerciseCard({ exercise, url, onOpen, load }: Props) {
  const main = mainMuscles(exercise)
  return (
    <button type="button" className="exercise-card" onClick={onOpen}>
      <span className="exercise-art">
        {url ? <img src={url} alt="" loading="lazy" /> : <BodyThumb links={exercise.muscles} label={main ? `Trabalha ${main}` : 'Sem músculo marcado'} load={load} />}
      </span>
      <b>{exercise.name}</b>
      <small className="muted">{main || (exercise.measure === 'time' ? 'Tempo' : '—')}</small>
      {!exercise.active && <span className="exercise-off">Inativo</span>}
    </button>
  )
}
