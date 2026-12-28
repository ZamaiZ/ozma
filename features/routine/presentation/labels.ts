import type {
  DayBlock,
  FocusOutcome,
  ItemFeature,
  TriggerTag,
} from "../application/contracts"

export const blockLabels: Record<DayBlock, string> = {
  morning: "Manhã",
  afternoon: "Tarde",
  night: "Noite",
}

export const triggerLabels: Record<TriggerTag, string> = {
  message: "Mensagem",
  meetup: "Encontro",
  alone: "Sozinho em casa",
  boredom: "Tédio",
  anxiety: "Ansiedade",
  tired: "Cansaço",
  other: "Outro",
}

export const outcomeLabels: Record<FocusOutcome, string> = {
  charge: "Cobrança",
  proposal: "Proposta",
  application: "Candidatura",
  portfolio: "Currículo/portfólio",
  build_only: "Só construí",
  nothing: "Nada",
}

export const featureLabels: Record<ItemFeature, string> = {
  focus: "Bloco de foco",
  training: "Treino",
}

function dateParts(localDate: string) {
  const parts = new Intl.DateTimeFormat("pt-BR", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).formatToParts(new Date(`${localDate}T12:00:00Z`))
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value.replace(".", "") ?? ""
  return { weekday: part("weekday"), day: part("day"), month: part("month") }
}

/** "Seg, 28 dez". */
export function formatDayTitle(localDate: string) {
  const { weekday, day, month } = dateParts(localDate)
  return `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)}, ${day} ${month}`
}

/** "Dia 1 de 90 · Mês 1: corte e limpeza". */
export function formatCycle(day: number, length: number) {
  if (day < 1) {
    const left = 1 - day
    return `O ciclo começa em ${left} ${left === 1 ? "dia" : "dias"}`
  }
  if (day > length) return `Dia ${day} · ciclo de ${length} dias concluído`
  const phase =
    day <= 30
      ? "Mês 1: corte e limpeza"
      : day <= 60
        ? "Mês 2: construção"
        : "Mês 3: expansão"
  return `Dia ${day} de ${length} · ${phase}`
}
