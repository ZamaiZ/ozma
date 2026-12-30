import { SLOTS, type Choice, type Fruit, type Menu, type Slot } from './menu'

export type Values = { kcal: number | null; protein: number | null; carb: number | null; fat: number | null }
/** O que a tela mostra de uma escolha. `plate`: as fotos na ordem salada, proteína, carboidrato, feijão. */
export type Dish = Values & { name: string; photo: string | null; plate: string[] | null; fruit: Fruit | null; estimated: boolean }
export type Source = 'menu' | 'quick' | 'off'
/** O registro de uma refeição num dia. Os valores são copiados: mudar o cardápio não muda o passado. */
export type MealLog = Values & { slot: Slot; source: Source; choice: Choice | null; name: string; eatenAt: string | null }
export type Meal = Dish & { slot: Slot; time: string; source: Source; choice: Choice | null; eaten: boolean }
export type OffMenu = { name: string; kcal: number | null; protein: number | null }

/** `null` quando a escolha aponta para algo que o cardápio não tem mais. */
export function dishOf(menu: Menu, choice: Choice): Dish | null {
  if (choice.kind === 'plate') {
    const protein = menu.proteins.find((p) => p.id === choice.protein)
    const carb = menu.carbs.find((c) => c.id === choice.carb)
    if (!protein || !carb) return null
    const sum = (key: 'kcal' | 'protein' | 'carb' | 'fat') => protein[key] + carb[key] + menu.fixed[key]
    const fixed = (name: string) => menu.fixed.items.find((i) => i.name === name)?.photo
    return {
      name: `${protein.name} + ${carb.name.toLowerCase()}`,
      kcal: sum('kcal'),
      protein: sum('protein'),
      carb: sum('carb'),
      fat: sum('fat'),
      photo: null,
      plate: [fixed('Salada'), protein.photo, carb.photo, fixed('Feijão')].filter((p): p is string => !!p),
      fruit: null,
      estimated: true,
    }
  }
  const option = choice.kind === 'quick' ? menu.quick : [...menu.breakfast, ...menu.snack].find((o) => o.id === choice.option)
  if (!option) return null
  // só onde a opção já pede fruta é que dá para trocar
  const fruit = option.fruit ? (menu.fruits.find((f) => f.id === (choice.fruit ?? option.fruit)) ?? null) : null
  const { name, photo, kcal, protein, carb, fat } = option
  return { name, photo, kcal, protein, carb, fat, plate: null, fruit, estimated: choice.kind === 'quick' }
}

/** A opção da semana pronta naquele dia da semana. */
export const suggestion = (menu: Menu, day: string, slot: Slot): Choice => menu.week[new Date(`${day}T12:00:00Z`).getUTCDay()][slot]

export function chosen(menu: Menu, slot: Slot, choice: Choice, eatenAt: string | null): MealLog {
  const dish = dishOf(menu, choice)
  if (!dish) throw new Error('escolha fora do cardápio')
  const { name, kcal, protein, carb, fat } = dish
  return { slot, source: choice.kind === 'quick' ? 'quick' : 'menu', choice, name, kcal, protein, carb, fat, eatenAt }
}

/** Arredonda para o que o banco guarda: energia inteira, proteína com uma casa. */
export const offLog = (slot: Slot, { name, kcal, protein }: OffMenu, eatenAt: string): MealLog => ({
  slot,
  source: 'off',
  choice: null,
  name: name.trim(),
  kcal: kcal === null ? null : Math.round(kcal),
  protein: protein === null ? null : Math.round(protein * 10) / 10,
  carb: null,
  fat: null,
  eatenAt,
})

/** O que sobra ao desmarcar: "comi fora" some; o resto fica escolhido. */
export const unmarked = (log: MealLog): MealLog | null => (log.source === 'off' ? null : { ...log, eatenAt: null })

const NOTHING: Dish = { name: 'Escolha uma opção', kcal: null, protein: null, carb: null, fat: null, photo: null, plate: null, fruit: null, estimated: false }

export function dayMeals(menu: Menu, day: string, logs: MealLog[]): Meal[] {
  return SLOTS.map((slot) => {
    const time = menu.times[slot]
    const log = logs.find((l) => l.slot === slot)
    const dish = log?.choice ? dishOf(menu, log.choice) : null
    // comida ou "comi fora": vale o que foi copiado; só trocada precisa existir no cardápio
    if (log && (log.eatenAt || dish)) {
      const { source, choice, name, kcal, protein, carb, fat } = log
      return { ...(dish ?? NOTHING), slot, time, source, choice, name, kcal, protein, carb, fat, eaten: !!log.eatenAt }
    }
    const choice = suggestion(menu, day, slot)
    return { ...(dishOf(menu, choice) ?? NOTHING), slot, time, source: choice.kind === 'quick' ? 'quick' : 'menu', choice, eaten: false }
  })
}

/** A refeição em destaque: a tocada, ou a primeira não marcada. */
export const focusMeal = (meals: Meal[], picked: Slot | null): Meal | null => meals.find((m) => (picked ? m.slot === picked : !m.eaten)) ?? null

export function totals(meals: Meal[]): { kcal: number; protein: number } {
  const eaten = meals.filter((m) => m.eaten)
  return { kcal: eaten.reduce((sum, m) => sum + (m.kcal ?? 0), 0), protein: eaten.reduce((sum, m) => sum + (m.protein ?? 0), 0) }
}

const within = (value: number | null, max: number) => value === null || (value >= 0 && value <= max)

/** O que falta para gravar o "comi fora", ou `null`. Os limites são os do banco. */
export function checkOffMenu({ name, kcal, protein }: OffMenu): string | null {
  const title = name.trim()
  if (!title) return 'Diga o que foi.'
  if (title.length > 60) return 'Use até 60 caracteres.'
  if (!within(kcal, 5000)) return 'A energia vai de 0 a 5.000 kcal.'
  return within(protein, 500) ? null : 'A proteína vai de 0 a 500 g.'
}
