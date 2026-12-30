import { Link } from 'react-router-dom'
import { Reveal } from '../../../shared/motion/Reveal'
import { useToast } from '../../../shared/overlay/Toast'
import type { Which } from '../../day/application/writable'
import { focusMeal } from '../domain/meals'
import { SLOT_LABELS } from './labels'
import { MealPicture } from './MealPicture'
import { useMeals } from './useMeals'
import { useTapGuard } from './useTapGuard'
import './meals.css'

/** No Hoje: a próxima refeição, com um toque para marcar. Some quando o dia está registrado. */
export default function NextMealCard({ which }: { which: Which }) {
  const meals = useMeals(which)
  const toast = useToast()
  const tap = useTapGuard()
  if (meals.state.status === 'loading') return null
  const meal = meals.state.status === 'ready' ? focusMeal(meals.state.meals, null) : null
  if (meals.state.status === 'ready' && !meal) return null

  function eat() {
    if (!meal || !tap()) return
    const undo = meals.eat(meal.slot)
    if (undo) toast(`${SLOT_LABELS[meal.slot]} anotado.`, undefined, { label: 'Desfazer', run: undo })
  }

  return (
    <Reveal as="section" className="card next-meal">
      <h2>Próxima refeição</h2>
      {meal ? (
        <div className="next-meal-row">
          <Link to="/refeicoes" className="next-meal-open">
            <MealPicture dish={meal} size={60} />
            <span className="meal-text">
              <small>
                {SLOT_LABELS[meal.slot]} · {meal.time}
              </small>
              <b>{meal.name}</b>
            </span>
          </Link>
          <button type="button" className="btn btn-primary btn-sm" onClick={eat}>
            Comi
          </button>
        </div>
      ) : (
        <div className="next-meal-row">
          <p role="alert">Não foi possível carregar as refeições.</p>
          <button type="button" className="btn btn-ghost btn-sm" onClick={meals.retry}>
            Tentar de novo
          </button>
        </div>
      )}
    </Reveal>
  )
}
