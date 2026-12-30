import { useEffect, useState } from 'react'
import { FaCalendarDays, FaKitchenSet } from 'react-icons/fa6'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Reveal } from '../../../shared/motion/Reveal'
import { useToast } from '../../../shared/overlay/Toast'
import type { Which } from '../../day/application/writable'
import { focusMeal, type Meal } from '../domain/meals'
import type { Slot } from '../domain/menu'
import { SLOT_LABELS } from './labels'
import { MealHero } from './MealHero'
import { MealRings } from './MealRings'
import { MealRow } from './MealRow'
import { OffMenuSheet } from './OffMenuSheet'
import { SwapSheet } from './SwapSheet'
import { WeekSheet } from './WeekSheet'
import { useMeals } from './useMeals'
import { useMealWater } from './useMealWater'
import { useTapGuard } from './useTapGuard'
import './meals.css'

const dateLabel = (day: string) => new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${day}T12:00:00Z`))

/** Uma folha aberta sobre uma refeição; `visit` troca a cada abertura, para ela nascer limpa. */
type Sheet = { visit: number; slot: Slot; open: boolean } | null
const opened = (slot: Slot) => (sheet: Sheet) => ({ visit: (sheet?.visit ?? 0) + 1, slot, open: true })
const shut = (sheet: Sheet) => sheet && { ...sheet, open: false }

export default function MealsPage() {
  const [which, setWhich] = useState<Which>('today')
  /** A refeição tocada na lista; sem ela, o destaque é a próxima. */
  const [picked, setPicked] = useState<Slot | null>(null)
  const meals = useMeals(which)
  const toast = useToast()
  const view = meals.state.status === 'ready' ? meals.state : null
  const water = useMealWater(view?.day ?? null, which === 'today')
  const focus = view ? focusMeal(view.meals, picked) : null
  const next = view ? focusMeal(view.meals, null) : null
  const tap = useTapGuard()
  const [swap, setSwap] = useState<Sheet>(null)
  const [off, setOff] = useState<Sheet>(null)
  const [week, setWeek] = useState(false)

  // chegando pelo "+" com "Comi fora": o campo abre assim que o dia de hoje estiver na tela
  const location = useLocation()
  const navigate = useNavigate()
  const asked = !!(location.state as { fora?: boolean } | null)?.fora
  const [wanted, setWanted] = useState(false)

  useEffect(() => {
    if (!asked) return
    // limpa antes de abrir: recarregar ou voltar não pode abrir a folha de novo
    navigate(location.pathname, { replace: true, state: null })
    setWanted(true)
    show('today')
  }, [asked])

  useEffect(() => {
    if (!wanted || which !== 'today' || !view) return
    setWanted(false)
    if (next) setOff(opened(next.slot))
  }, [wanted, which, view])

  const offerUndo = (message: string, undo: () => void) => toast(message, undefined, { label: 'Desfazer', run: undo })

  function done(slot: Slot, undo: (() => void) | null) {
    if (!undo) return
    if (slot === focus?.slot) setPicked(null)
    offerUndo(`${SLOT_LABELS[slot]} anotado.`, undo)
  }

  /** Desmarcar ou trocar uma "comi fora" apaga o que foi digitado: precisa ter volta. */
  function keepTyped(before: Meal, what: string, undo: () => void) {
    if (before.source === 'off') offerUndo(`${SLOT_LABELS[before.slot]} ${what}.`, undo)
  }

  function uneat(meal: Meal) {
    const undo = meals.uneat(meal.slot)
    if (undo) keepTyped(meal, 'desmarcado', undo)
  }

  function eatFocus(slot: Slot) {
    if (tap()) done(slot, meals.eat(slot))
  }

  function show(day: Which) {
    setWhich(day)
    setPicked(null)
  }

  return (
    <>
      <Reveal as="header" className="meal-head page-head">
        <p className="muted">{view ? `${which === 'yesterday' ? 'Ontem · ' : ''}${dateLabel(view.day)}` : ' '}</p>
        <h1>Refeições</h1>
        <button type="button" className="link-btn" onClick={() => show(which === 'today' ? 'yesterday' : 'today')}>
          {which === 'today' ? 'Ver ontem' : 'Ver hoje'}
        </button>
      </Reveal>

      {meals.state.status === 'loading' && (
        <p className="loading" role="status">
          Carregando…
        </p>
      )}
      {meals.state.status === 'error' && (
        <Reveal className="card empty">
          <p role="alert">Não foi possível carregar as refeições.</p>
          <button type="button" className="btn btn-primary" onClick={meals.retry}>
            Tentar de novo
          </button>
        </Reveal>
      )}

      {view && (
        <>
          <MealRings meals={view.meals} goals={view.menu.goals} water={water} />
          {focus ? (
            // a chave troca o botão junto com a refeição
            <MealHero key={focus.slot} meal={focus} next={focus.slot === next?.slot} onEat={() => eatFocus(focus.slot)} onUneat={() => uneat(focus)} onSwap={() => setSwap(opened(focus.slot))} onOff={() => setOff(opened(focus.slot))} />
          ) : (
            <Reveal as="section" className="card meal-hero">
              <h2>Dia registrado</h2>
              <small>As quatro refeições estão marcadas.</small>
            </Reveal>
          )}
          <ul className="meal-list">
            {view.meals
              .filter((m) => m.slot !== focus?.slot)
              .map((meal) => (
                <MealRow key={meal.slot} meal={meal} onOpen={() => setPicked(meal.slot)} onToggle={() => (meal.eaten ? uneat(meal) : done(meal.slot, meals.eat(meal.slot)))} />
              ))}
          </ul>

          <div className="meal-more">
            <button type="button" className="btn btn-ghost" aria-haspopup="dialog" onClick={() => setWeek(true)}>
              <FaCalendarDays aria-hidden="true" /> Semana pronta
            </button>
            <Link to="/refeicoes/cozinha" className="btn btn-ghost">
              <FaKitchenSet aria-hidden="true" /> Cozinha
            </Link>
          </div>

          <WeekSheet
            open={week}
            menu={view.menu}
            day={view.day}
            onClose={() => setWeek(false)}
            onReset={() => {
              meals.reset()
              setPicked(null)
              setWeek(false)
            }}
          />

          {swap && (
            <SwapSheet
              key={swap.visit}
              open={swap.open}
              slot={swap.slot}
              menu={view.menu}
              meal={view.meals.find((m) => m.slot === swap.slot)!}
              onClose={() => setSwap(shut)}
              onUse={(choice) => {
                const before = view.meals.find((m) => m.slot === swap.slot)!
                const undo = meals.choose(swap.slot, choice)
                // o dia virou: a folha fica, para confirmar com um segundo toque
                if (!undo) return
                keepTyped(before, 'trocado', undo)
                setSwap(shut)
              }}
              onEat={(choice) => {
                const undo = meals.eat(swap.slot, choice)
                // o dia virou: a folha fica, para confirmar com um segundo toque
                if (!undo) return
                done(swap.slot, undo)
                setSwap(shut)
              }}
            />
          )}
          {off && (
            <OffMenuSheet
              key={off.visit}
              open={off.open}
              slot={off.slot}
              onClose={() => setOff(shut)}
              onSubmit={(input) => {
                const undo = meals.off(off.slot, input)
                if (!undo) return
                done(off.slot, undo)
                setOff(shut)
              }}
            />
          )}
        </>
      )}
    </>
  )
}
