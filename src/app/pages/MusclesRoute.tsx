/** A tela Músculos com o catálogo ligado. */
import { MusclesPage } from '../../features/body/presentation/MusclesPage'
import { catalog } from '../catalog'

const exercises = () => catalog.list()

export default function MusclesRoute() {
  return <MusclesPage loadExercises={exercises} />
}
