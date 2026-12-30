export const SLOTS = ['breakfast', 'lunch', 'snack', 'dinner'] as const
export type Slot = (typeof SLOTS)[number]
export type FruitId = 'banana' | 'mamao' | 'manga' | 'abacaxi' | 'uva' | 'pessego' | 'ameixa' | 'lichia' | 'coco'

export type Macros = { kcal: number; protein: number; carb: number; fat: number }
/** Uma opção pronta de café, lanche ou refeição rápida. `photo` é o nome do arquivo em `public/img/food/`. */
export type Option = Macros & { id: string; name: string; items: string[]; photo: string; fruit?: FruitId }
/** Uma proteína ou um carboidrato do prato de almoço e jantar. */
export type Part = Macros & { id: string; name: string; portion: string; photo: string }
export type Fruit = { id: FruitId; name: string; portion: string; photo: string }

export type Choice =
  | { kind: 'option'; option: string; fruit?: FruitId }
  | { kind: 'plate'; protein: string; carb: string }
  | { kind: 'quick'; fruit?: FruitId }

export type Menu = {
  version: number
  goals: { kcal: number; protein: number }
  times: Record<Slot, string>
  breakfast: Option[]
  snack: Option[]
  proteins: Part[]
  carbs: Part[]
  /** O que vai em todo prato. */
  fixed: Macros & { items: { name: string; portion: string; photo: string }[] }
  fruits: Fruit[]
  quick: Option
  /** Índice 0 é domingo. */
  week: Record<Slot, Choice>[]
}
