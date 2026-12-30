import { Reveal } from '../../../shared/motion/Reveal'
import { formatVolume } from '../../day/domain/water'
import { totals, type Meal } from '../domain/meals'
import type { Menu } from '../domain/menu'
import { number } from './labels'

const AROUND = 2 * Math.PI * 25

function Ring({ tone, part, value, label }: { tone: string; part: number; value: string; label: string }) {
  return (
    <div className="meal-ring" style={{ ['--tone' as string]: `var(${tone})` }}>
      <svg viewBox="0 0 56 56" aria-hidden="true">
        <circle cx="28" cy="28" r="25" />
        <circle cx="28" cy="28" r="25" strokeDasharray={AROUND} strokeDashoffset={AROUND * (1 - Math.min(1, part))} opacity={part > 0 ? 1 : 0} />
      </svg>
      <b>{value}</b>
      <small>{label}</small>
    </div>
  )
}

/** Proteína, energia e água contra a meta. Passar dela não muda a cor. */
export function MealRings({ meals, goals, water }: { meals: Meal[]; goals: Menu['goals']; water: { ml: number; goalMl: number } | null }) {
  const { kcal, protein } = totals(meals)
  return (
    <Reveal as="section" className="card meal-rings" aria-label="Metas do dia">
      <Ring tone="--pri" part={protein / goals.protein} value={`${number(protein)} g`} label={`proteína de ${number(goals.protein)}`} />
      <Ring tone="--kcal" part={kcal / goals.kcal} value={number(kcal)} label={`kcal de ${number(goals.kcal)}`} />
      <Ring tone="--water" part={water ? water.ml / water.goalMl : 0} value={water ? formatVolume(water.ml) : '–'} label={water ? `água de ${formatVolume(water.goalMl)}` : 'água'} />
    </Reveal>
  )
}
