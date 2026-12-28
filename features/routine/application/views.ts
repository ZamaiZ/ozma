import type {
  DayBlock,
  SettingsView,
  TodayItem,
  TodayView,
} from "./contracts"
import { addDays, cycleDay } from "./day"
import { essentialIdsOn, type EssentialPeriod } from "./essentials"
import type {
  CycleRecord,
  DayRecords,
  ItemRecord,
} from "./ports/routine-repository"

const blockRank: Record<DayBlock, number> = {
  morning: 0,
  afternoon: 1,
  night: 2,
}

/** Bloco, depois horário (sem horário por último), depois a posição. */
export function compareItems(
  a: Pick<ItemRecord, "block" | "time" | "position">,
  b: Pick<ItemRecord, "block" | "time" | "position">
) {
  return (
    (a.block ? blockRank[a.block] : 3) - (b.block ? blockRank[b.block] : 3) ||
    (a.time ?? "99:99").localeCompare(b.time ?? "99:99") ||
    a.position - b.position
  )
}

/** Só troca de posição quem a ordenação por bloco e horário deixa empatado. */
export function canSwap(
  a: Pick<ItemRecord, "kind" | "block" | "time">,
  b: Pick<ItemRecord, "kind" | "block" | "time">
) {
  return a.kind === b.kind && a.block === b.block && a.time === b.time
}

function isScheduled(
  item: ItemRecord
): item is ItemRecord & { block: DayBlock } {
  return item.kind === "do" && item.block !== null
}

export function buildTodayView(
  records: DayRecords,
  localDate: string,
  isToday: boolean
): TodayView {
  const previousDate = addDays(localDate, -1)
  const essentials = essentialIdsOn(records.periods, localDate)
  const checkins = new Map(records.checkins.map((c) => [c.itemId, c]))
  const closure = records.closures.find((c) => c.localDate === localDate)
  const previous = records.closures.find((c) => c.localDate === previousDate)

  const items: TodayItem[] = records.items
    .filter(isScheduled)
    // Arquivado continua visível no dia em que ainda é essencial.
    .filter((item) => item.active || essentials.has(item.id))
    .sort(compareItems)
    .map((item) => {
      const checkin = checkins.get(item.id)
      const autoDone = item.feature === "training" && records.trained
      return {
        id: item.id,
        title: item.title,
        block: item.block,
        time: item.time,
        feature: item.feature,
        essential: essentials.has(item.id),
        done: Boolean(checkin) || autoDone,
        autoDone,
        minutes: checkin?.minutes ?? null,
        outcome: checkin?.outcome ?? null,
      }
    })

  return {
    localDate,
    cycleDay: records.cycle
      ? cycleDay(records.cycle.startedOn, localDate)
      : null,
    cycleLength: records.cycle?.lengthDays ?? null,
    items,
    reduce: records.items
      .filter((item) => item.kind === "reduce" && item.active)
      .sort(compareItems)
      .map((item) => ({
        id: item.id,
        label: item.nickname ?? "Sem apelido",
        usesToday: records.useItemIds.filter((id) => id === item.id).length,
      })),
    yesterdayOpen:
      isToday &&
      !previous &&
      essentialIdsOn(records.periods, previousDate).size > 0,
    firstThing: previous?.firstTomorrow ?? null,
    closure: closure
      ? {
          beforeText: closure.beforeText,
          firstTomorrow: closure.firstTomorrow,
          screenMinutes: closure.screenMinutes,
        }
      : null,
    needsOnboarding:
      isToday && records.items.length === 0 && records.cycle === null,
  }
}

export function buildSettingsView(
  records: {
    items: ItemRecord[]
    periods: EssentialPeriod[]
    cycle: CycleRecord | null
  },
  localDate: string
): SettingsView {
  const today = essentialIdsOn(records.periods, localDate)
  const open = new Set(
    records.periods.filter((p) => p.validUntil === null).map((p) => p.itemId)
  )
  return {
    localDate,
    cycleStartedOn: records.cycle?.startedOn ?? null,
    items: records.items
      .filter((item) => item.active)
      .sort(compareItems)
      .map((item) => ({
        id: item.id,
        kind: item.kind,
        title: item.title,
        nickname: item.nickname,
        block: item.block,
        time: item.time,
        feature: item.feature,
        essential: open.has(item.id),
        essentialToday: today.has(item.id),
      })),
  }
}
