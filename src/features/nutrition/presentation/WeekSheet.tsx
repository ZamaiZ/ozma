import { Overlay } from '../../../shared/overlay/Overlay'
import { dishOf } from '../domain/meals'
import { SLOTS, type Menu } from '../domain/menu'
import { nutrition, SLOT_LABELS } from './labels'

/** Como no PDF: de segunda a domingo. O cardápio conta a partir do domingo. */
const DAYS = [
  [1, 'Segunda'],
  [2, 'Terça'],
  [3, 'Quarta'],
  [4, 'Quinta'],
  [5, 'Sexta'],
  [6, 'Sábado'],
  [0, 'Domingo'],
] as const

type Props = { open: boolean; menu: Menu; day: string; onReset: () => void; onClose: () => void }

/** A semana pronta, para consulta, e a volta às sugestões do dia na tela. */
export function WeekSheet({ open, menu, day, onReset, onClose }: Props) {
  const today = new Date(`${day}T12:00:00Z`).getUTCDay()
  return (
    <Overlay
      open={open}
      onClose={onClose}
      title="Semana pronta"
      variant="drawer"
      footer={
        <button type="button" className="btn btn-ghost btn-block" onClick={onReset}>
          Voltar às sugestões
        </button>
      }
    >
      <div className="week">
        {DAYS.map(([index, name]) => {
          const meals = SLOTS.map((slot) => ({ slot, dish: dishOf(menu, menu.week[index][slot]) }))
          const sum = (key: 'kcal' | 'protein') => meals.reduce((total, m) => total + (m.dish?.[key] ?? 0), 0)
          return (
            <section key={index} className="week-day" aria-current={index === today ? 'date' : undefined}>
              <header>
                <h3>{name}</h3>
                <small>{nutrition({ kcal: sum('kcal'), protein: Math.round(sum('protein')) }, 'g')}</small>
              </header>
              <dl>
                {meals.map(({ slot, dish }) => (
                  <div key={slot}>
                    <dt>{SLOT_LABELS[slot]}</dt>
                    <dd>{dish?.name ?? '–'}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )
        })}
      </div>
    </Overlay>
  )
}
