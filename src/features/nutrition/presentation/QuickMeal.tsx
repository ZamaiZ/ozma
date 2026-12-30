import { useNavigate } from 'react-router-dom'
import { useToast } from '../../../shared/overlay/Toast'
import { focusMeal } from '../domain/meals'
import { SLOT_LABELS } from './labels'
import { useMeals } from './useMeals'
import './meals.css'

/** A refeição na folha do "+": marcar a próxima pelo nome, ou anotar que comeu fora. Sempre hoje. */
export default function QuickMeal({ onDone }: { onDone: () => void }) {
  const meals = useMeals('today')
  const toast = useToast()
  const navigate = useNavigate()
  if (meals.state.status !== 'ready') return null
  const meal = focusMeal(meals.state.meals, null)
  if (!meal) return null

  function eat() {
    const undo = meals.eat(meal!.slot)
    onDone()
    if (undo) toast(`${SLOT_LABELS[meal!.slot]} anotado.`, undefined, { label: 'Desfazer', run: undo })
  }

  function away() {
    onDone()
    navigate('/refeicoes', { state: { fora: true } })
  }

  return (
    <div className="swap-group quick-meal" role="group" aria-label="Refeição">
      <h3 className="muted">Refeição</h3>
      <div className="pills">
        <button type="button" className="pill" onClick={eat}>
          Comi: {meal.name}
        </button>
        <button type="button" className="pill" onClick={away}>
          Comi fora
        </button>
      </div>
    </div>
  )
}
