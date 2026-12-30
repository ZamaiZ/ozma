import { useState } from 'react'
import { FaAngleLeft } from 'react-icons/fa6'
import { Link } from 'react-router-dom'
import { Reveal } from '../../../shared/motion/Reveal'
import { PREP, PREP_NOTE, SHOPPING, SHOPPING_NOTE, STEPS, TIPS } from '../domain/kitchen'
import { hideBroken, photoUrl } from './MealPicture'
import './meals.css'

const KEY = 'ozma.compras'

/** As marcas ficam neste aparelho; sem onde guardar, valem até sair da tela. */
function stored(): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : []
  } catch {
    return []
  }
}

/** A foto ao lado de uma dica. */
const TIP_PHOTOS: Record<string, string> = { 'Molho de iogurte': 'molho-de-iogurte', 'Lentilha no lugar do feijão': 'lentilha' }

const Photo = ({ name }: { name: string }) => <img src={photoUrl(name)} alt="" loading="lazy" draggable={false} onError={hideBroken} />

export default function KitchenPage() {
  const [marked, setMarked] = useState(stored)

  function keep(next: string[]) {
    setMarked(next)
    try {
      localStorage.setItem(KEY, JSON.stringify(next))
    } catch {
      // armazenamento bloqueado: a marca fica só na tela
    }
  }

  return (
    <>
      <Reveal as="header" className="meal-head page-head">
        <Link to="/refeicoes" className="link-btn">
          <FaAngleLeft aria-hidden="true" /> Refeições
        </Link>
        <h1>Cozinha</h1>
        <p className="muted">{PREP_NOTE}</p>
      </Reveal>

      {PREP.map((day) => (
        <Reveal as="section" className="card" key={day.when}>
          <div>
            <h2>{day.when}</h2>
            <p className="muted">{day.covers}</p>
          </div>
          <ul className="prep">
            {day.items.map((item) => (
              <li key={item.name}>
                <Photo name={item.photo} />
                <span>
                  <b>{item.amount}</b>
                  <small>{item.name}</small>
                </span>
              </li>
            ))}
          </ul>
        </Reveal>
      ))}

      <Reveal as="section" className="card">
        <div className="steps-head">
          <h2>Como preparar</h2>
          <Photo name="panela-de-pressao" />
        </div>
        <ol className="steps">
          {STEPS.map((step) => (
            <li key={step.title}>
              <b>{step.title}</b>
              <span className="muted">{step.text}</span>
            </li>
          ))}
        </ol>
      </Reveal>

      <Reveal as="section" className="card">
        <div className="card-head">
          <h2>Compras da semana</h2>
          <button type="button" className="link-btn" disabled={marked.length === 0} onClick={() => keep([])}>
            Desmarcar tudo
          </button>
        </div>
        {SHOPPING.map((group) => (
          <div className="swap-group" role="group" aria-label={group.title} key={group.title}>
            <h3 className="muted">{group.title}</h3>
            {group.items.map((item) => (
              <label className="shop-item" key={item.name}>
                <input type="checkbox" checked={marked.includes(item.name)} onChange={(e) => keep(e.target.checked ? [...marked, item.name] : marked.filter((n) => n !== item.name))} />
                <span>{item.name}</span>
                <small>{item.amount}</small>
              </label>
            ))}
          </div>
        ))}
        <p className="muted swap-note">{SHOPPING_NOTE}</p>
      </Reveal>

      <Reveal as="section" className="card">
        <h2>Dicas</h2>
        {TIPS.map((tip) => (
          <div className="tip" key={tip.title}>
            {TIP_PHOTOS[tip.title] && <Photo name={TIP_PHOTOS[tip.title]} />}
            <div>
              <h3>{tip.title}</h3>
              <p className="muted">{tip.text}</p>
            </div>
          </div>
        ))}
      </Reveal>
    </>
  )
}
