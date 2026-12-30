import { FaCheck } from 'react-icons/fa6'
import type { Meal } from '../domain/meals'
import { nutrition, SLOT_LABELS } from './labels'
import { MealPicture } from './MealPicture'

/** Uma refeição na lista: tocar leva ao destaque; o círculo marca. */
export function MealRow({ meal, onOpen, onToggle }: { meal: Meal; onOpen: () => void; onToggle: () => void }) {
  return (
    <li className="meal-row">
      <button type="button" className="meal-line" onClick={onOpen}>
        <MealPicture dish={meal} size={48} />
        <span className="meal-text">
          <small>
            {SLOT_LABELS[meal.slot]} · {meal.time}
          </small>
          <b>{meal.name}</b>
          <small>{nutrition(meal, 'g')}</small>
        </span>
      </button>
      <button type="button" className="chk" aria-label={`Comi: ${SLOT_LABELS[meal.slot]}`} aria-pressed={meal.eaten} onClick={onToggle}>
        <FaCheck aria-hidden="true" />
      </button>
    </li>
  )
}
