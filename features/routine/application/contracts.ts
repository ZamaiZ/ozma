export const itemKinds = ["do", "reduce"] as const
export const dayBlocks = ["morning", "afternoon", "night"] as const
export const itemFeatures = ["focus", "training"] as const
export const triggerTags = [
  "message",
  "meetup",
  "alone",
  "boredom",
  "anxiety",
  "tired",
  "other",
] as const
export const focusOutcomes = [
  "charge",
  "proposal",
  "application",
  "portfolio",
  "build_only",
  "nothing",
] as const

export type ItemKind = (typeof itemKinds)[number]
export type DayBlock = (typeof dayBlocks)[number]
export type ItemFeature = (typeof itemFeatures)[number]
export type TriggerTag = (typeof triggerTags)[number]
export type FocusOutcome = (typeof focusOutcomes)[number]
export type DayChoice = "today" | "yesterday"

export type TodayItem = {
  id: string
  title: string
  block: DayBlock
  time: string | null
  feature: ItemFeature | null
  essential: boolean
  done: boolean
  /** Marcado pela sessão de treino do dia: não pode ser desmarcado. */
  autoDone: boolean
  minutes: number | null
  outcome: FocusOutcome | null
}

/** Itens a reduzir só carregam o apelido para as telas. */
export type ReduceItem = { id: string; label: string; usesToday: number }

export type DayClosure = {
  beforeText: string | null
  firstTomorrow: string | null
  screenMinutes: number | null
}

export type TodayView = {
  localDate: string
  cycleDay: number | null
  cycleLength: number | null
  items: TodayItem[]
  reduce: ReduceItem[]
  yesterdayOpen: boolean
  firstThing: string | null
  closure: DayClosure | null
  needsOnboarding: boolean
}

export type SettingsItem = {
  id: string
  kind: ItemKind
  title: string
  nickname: string | null
  block: DayBlock | null
  time: string | null
  feature: ItemFeature | null
  /** Vale daqui em diante (período em aberto). */
  essential: boolean
  essentialToday: boolean
}

export type SettingsView = {
  localDate: string
  items: SettingsItem[]
  cycleStartedOn: string | null
}

export type ItemInput = {
  id?: string
  kind: ItemKind
  title: string
  nickname: string | null
  block: DayBlock | null
  time: string | null
  feature: ItemFeature | null
}

export type SetDoneInput = {
  itemId: string
  localDate: string
  done: boolean
  minutes?: number
  outcome?: FocusOutcome
}

export type LogUseInput = {
  itemId: string
  localDate: string
  trigger: TriggerTag
  note?: string | null
}

export type CloseDayInput = {
  localDate: string
  beforeText: string | null
  firstTomorrow: string | null
  screenMinutes: number | null
}

export type SetEssentialInput = { itemId: string; essential: boolean }
export type MoveItemInput = { itemId: string; direction: "up" | "down" }

export type OnboardingInput = {
  essentials: {
    title: string
    block: DayBlock
    time: string | null
    feature: ItemFeature | null
  }[]
  reduce: { title: string; nickname: string }[]
}

export type ActionResult<Data = null> =
  | { ok: true; data: Data }
  | { ok: false; message: string }

/** Escritas que a tela Hoje precisa; a composição em `app/` as implementa. */
export type DayActions = {
  setDone(input: SetDoneInput): Promise<ActionResult>
  logUse(input: LogUseInput): Promise<ActionResult<{ eventId: string }>>
  removeUse(eventId: string): Promise<ActionResult>
  closeDay(input: CloseDayInput): Promise<ActionResult>
  saveItem(input: ItemInput): Promise<ActionResult<{ id: string }>>
  completeOnboarding(input: OnboardingInput): Promise<ActionResult>
}

export type SettingsActions = {
  saveItem(input: ItemInput): Promise<ActionResult<{ id: string }>>
  setEssential(input: SetEssentialInput): Promise<ActionResult>
  archiveItem(itemId: string): Promise<ActionResult>
  moveItem(input: MoveItemInput): Promise<ActionResult>
  setCycleStart(startedOn: string): Promise<ActionResult>
}
