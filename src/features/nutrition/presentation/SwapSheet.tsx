import { useState } from 'react'
import { Overlay } from '../../../shared/overlay/Overlay'
import { dishOf, type Meal } from '../domain/meals'
import type { Choice, Menu, Slot } from '../domain/menu'
import { number, nutrition, SLOT_LABELS } from './labels'
import { hideBroken, MealPicture, photoUrl } from './MealPicture'
import { PlateBuilder } from './PlateBuilder'

type Props = {
  open: boolean
  slot: Slot
  menu: Menu
  meal: Meal
  /** Troca sem marcar. */
  onUse: (choice: Choice) => void
  onEat: (choice: Choice) => void
  onClose: () => void
}

const isPlate = (slot: Slot) => slot === 'lunch' || slot === 'dinner'

/** O que já vem escolhido: a opção atual; numa "comi fora", a primeira do cardápio. */
function initial(menu: Menu, slot: Slot, meal: Meal): Choice {
  if (meal.choice && dishOf(menu, meal.choice)) return meal.choice
  if (slot === 'lunch' || slot === 'dinner') return { kind: 'plate', protein: menu.proteins[0].id, carb: menu.carbs[0].id }
  return { kind: 'option', option: menu[slot][0].id }
}

/** Trocar a refeição: as opções prontas, ou o prato que se monta. */
export function SwapSheet({ open, slot, menu, meal, onUse, onEat, onClose }: Props) {
  const [choice, setChoice] = useState(() => initial(menu, slot, meal))
  const dish = dishOf(menu, choice)
  if (!dish) return null

  const options = slot === 'lunch' || slot === 'dinner' ? [] : menu[slot]
  const option = choice.kind === 'plate' ? null : choice.kind === 'quick' ? menu.quick : options.find((o) => o.id === choice.option)
  const approx = dish.estimated ? '≈ ' : ''

  return (
    <Overlay
      open={open}
      onClose={onClose}
      title="Trocar"
      subtitle={SLOT_LABELS[slot]}
      variant="drawer"
      footer={
        <div className="swap-foot">
          <p role="status">
            <b>{nutrition(dish)}</b>
            {dish.carb !== null && dish.fat !== null && (
              <small>
                {approx}
                {number(dish.carb)} g carbo · {approx}
                {number(dish.fat)} g gordura
              </small>
            )}
          </p>
          <button type="button" className="btn btn-ghost" onClick={() => onUse(choice)}>
            Usar
          </button>
          <button type="button" className="btn btn-primary" onClick={() => onEat(choice)}>
            Comi
          </button>
        </div>
      }
    >
      <div className="swap">
        {isPlate(slot) ? (
          <>
            <div className="swap-preview">
              <MealPicture dish={dish} size={150} />
              <h3>{dish.name}</h3>
            </div>
            <PlateBuilder menu={menu} value={choice.kind === 'plate' ? choice : { protein: null, carb: null }} onChange={(protein, carb) => setChoice({ kind: 'plate', protein, carb })} />
          </>
        ) : (
          <>
            <div className="swap-options" role="group" aria-label="Opções">
              {options.map((o) => (
                <button key={o.id} type="button" className="swap-card" aria-pressed={choice.kind === 'option' && choice.option === o.id} onClick={() => setChoice({ kind: 'option', option: o.id })}>
                  <MealPicture dish={{ photo: o.photo, plate: null, fruit: null }} size={84} />
                  <b>{o.name}</b>
                  <small>{nutrition(o, 'g')}</small>
                </button>
              ))}
            </div>
            {option && <p className="muted swap-note">{option.items.join(', ')}.</p>}
          </>
        )}

        {option?.fruit && choice.kind !== 'plate' && (
          <div className="swap-group" role="group" aria-label="Fruta">
            <h3 className="muted">Fruta</h3>
            <div className="pills">
              {menu.fruits.map((fruit) => (
                <button key={fruit.id} type="button" className="pill meal-pill" aria-pressed={(choice.fruit ?? option.fruit) === fruit.id} onClick={() => setChoice({ ...choice, fruit: fruit.id })}>
                  <img src={photoUrl(fruit.photo)} alt="" draggable={false} onError={hideBroken} />
                  <span>
                    {fruit.name}
                    <small>{fruit.portion}</small>
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        <button type="button" className="swap-card swap-quick" aria-pressed={choice.kind === 'quick'} onClick={() => setChoice({ kind: 'quick' })}>
          <MealPicture dish={{ photo: menu.quick.photo, plate: null, fruit: null }} size={56} />
          <span>
            <b>{menu.quick.name}</b>
            <small>{menu.quick.items.join(', ')}</small>
            <small>{nutrition(menu.quick, 'g')}</small>
          </span>
        </button>
      </div>
    </Overlay>
  )
}
