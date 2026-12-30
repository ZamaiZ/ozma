import type { Menu, Part } from '../domain/menu'
import { hideBroken, photoUrl } from './MealPicture'

type Pick = { protein: string | null; carb: string | null }

function Parts({ title, parts, value, onPick }: { title: string; parts: Part[]; value: string | null; onPick: (id: string) => void }) {
  return (
    <div className="swap-group" role="group" aria-label={title}>
      <h3 className="muted">{title}</h3>
      <div className="pills">
        {parts.map((part) => (
          <button key={part.id} type="button" className="pill meal-pill" aria-pressed={part.id === value} onClick={() => onPick(part.id)}>
            <img src={photoUrl(part.photo)} alt="" draggable={false} onError={hideBroken} />
            <span>
              {part.name}
              <small>{part.portion}</small>
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}

/** "Monte o prato": uma proteína, um carboidrato e o que vai sempre. */
export function PlateBuilder({ menu, value, onChange }: { menu: Menu; value: Pick; onChange: (protein: string, carb: string) => void }) {
  return (
    <>
      <Parts title="Proteína" parts={menu.proteins} value={value.protein} onPick={(id) => onChange(id, value.carb ?? menu.carbs[0].id)} />
      <Parts title="Carboidrato" parts={menu.carbs} value={value.carb} onPick={(id) => onChange(value.protein ?? menu.proteins[0].id, id)} />
      <p className="muted swap-note">Vai em todo prato: {menu.fixed.items.map((i) => `${i.name.toLowerCase()} (${i.portion})`).join(', ')}.</p>
    </>
  )
}
