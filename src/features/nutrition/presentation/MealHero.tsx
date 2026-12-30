import { FaCheck, FaRightLeft, FaStore } from 'react-icons/fa6'
import { Reveal } from '../../../shared/motion/Reveal'
import type { Meal } from '../domain/meals'
import { nutrition, SLOT_LABELS } from './labels'
import { MealPicture } from './MealPicture'

type Props = { meal: Meal; next: boolean; onEat: () => void; onUneat: () => void; onSwap: () => void; onOff: () => void }

/** A refeição em destaque: foto grande e uma ação. */
export function MealHero({ meal, next, onEat, onUneat, onSwap, onOff }: Props) {
  return (
    <Reveal as="section" className="card meal-hero" aria-label="Refeição em destaque">
      <small>
        {next && 'Próxima · '}
        {SLOT_LABELS[meal.slot]} · {meal.time}
      </small>
      <MealPicture dish={meal} size={172} />
      <h2>{meal.name}</h2>
      <small>{nutrition(meal)}</small>
      {meal.eaten ? (
        <button type="button" className="btn btn-ghost btn-block" aria-pressed="true" onClick={onUneat}>
          <FaCheck aria-hidden="true" /> Comido
        </button>
      ) : (
        <button type="button" className="btn btn-primary btn-block" onClick={onEat}>
          Comi
        </button>
      )}
      <div className="meal-links">
        <button type="button" className="link-btn" onClick={onSwap}>
          <FaRightLeft aria-hidden="true" /> Trocar
        </button>
        <button type="button" className="link-btn" onClick={onOff}>
          <FaStore aria-hidden="true" /> Comi fora
        </button>
      </div>
    </Reveal>
  )
}
