import { logServerDiagnostic } from "@/infrastructure/diagnostics/server"
import type { createSupabaseServerClient } from "@/infrastructure/supabase/server"

import type {
  DayBlock,
  FocusOutcome,
  ItemFeature,
  ItemKind,
} from "../../application/contracts"
import { essentialsLimitMessage, RoutineError } from "../../application/errors"
import type { EssentialPeriod } from "../../application/essentials"
import type {
  CheckinRecord,
  ClosureRecord,
  CycleRecord,
  ItemFields,
  ItemRecord,
  RoutineRepository,
} from "../../application/ports/routine-repository"

type Database = Awaited<ReturnType<typeof createSupabaseServerClient>>

type ItemRow = {
  id: string
  kind: ItemKind
  title: string
  nickname: string | null
  block: DayBlock | null
  time_of_day: string | null
  feature: ItemFeature | null
  position: number
  active: boolean
}
type PeriodRow = {
  id: string
  item_id: string
  valid_from: string
  valid_until: string | null
}
type CheckinRow = {
  item_id: string
  minutes: number | null
  outcome_tag: FocusOutcome | null
}
type ClosureRow = {
  local_date: string
  before_text: string | null
  first_tomorrow: string | null
  screen_minutes: number | null
}
type CycleRow = { id: string; started_on: string; length_days: number }

const itemColumns =
  "id,kind,title,nickname,block,time_of_day,feature,position,active"
const periodColumns = "id,item_id,valid_from,valid_until"
const checkinColumns = "item_id,minutes,outcome_tag"
const cycleColumns = "id,started_on,length_days"

const toItem = (row: ItemRow): ItemRecord => ({
  id: row.id,
  kind: row.kind,
  title: row.title,
  nickname: row.nickname,
  block: row.block,
  time: row.time_of_day?.slice(0, 5) ?? null,
  feature: row.feature,
  position: row.position,
  active: row.active,
})
const toPeriod = (row: PeriodRow): EssentialPeriod => ({
  id: row.id,
  itemId: row.item_id,
  validFrom: row.valid_from,
  validUntil: row.valid_until,
})
const toCheckin = (row: CheckinRow): CheckinRecord => ({
  itemId: row.item_id,
  minutes: row.minutes,
  outcome: row.outcome_tag,
})
const toClosure = (row: ClosureRow): ClosureRecord => ({
  localDate: row.local_date,
  beforeText: row.before_text,
  firstTomorrow: row.first_tomorrow,
  screenMinutes: row.screen_minutes,
})
const toCycle = (row: CycleRow): CycleRecord => ({
  id: row.id,
  startedOn: row.started_on,
  lengthDays: row.length_days,
})
const toItemColumns = (fields: ItemFields) => ({
  kind: fields.kind,
  title: fields.title,
  nickname: fields.nickname,
  block: fields.block,
  time_of_day: fields.time,
  feature: fields.feature,
})

function check(
  operation: string,
  error: { code?: string; message: string } | null
) {
  if (!error) return
  if (error.message.includes("routine_essentials_limit"))
    throw new RoutineError(essentialsLimitMessage, "essentials_limit")
  if (error.message.includes("routine_essential_kind"))
    throw new RoutineError(
      "Só itens de rotina podem ser essenciais.",
      "invalid"
    )
  // Só o código vai para o log: a mensagem do banco pode citar dados da linha.
  logServerDiagnostic(
    { area: "routine", route: "routine", stage: operation },
    { code: error.code, name: "RoutineDatabaseError" }
  )
  throw new RoutineError("Não deu certo agora. Tente novamente.", "unavailable")
}

export function createSupabaseRoutineRepository(
  database: Database,
  ownerId: string
): RoutineRepository {
  async function listItems() {
    const { data, error } = await database
      .from("routine_items")
      .select(itemColumns)
      .order("position")
      .order("created_at")
    check("items.list", error)
    return (data ?? []).map(toItem)
  }

  async function listEssentialPeriods() {
    const { data, error } = await database
      .from("routine_essentials")
      .select(periodColumns)
    check("essentials.list", error)
    return (data ?? []).map(toPeriod)
  }

  async function readCycle() {
    const { data, error } = await database
      .from("journey_cycles")
      .select(cycleColumns)
      .order("started_on", { ascending: false })
      .limit(1)
    check("cycle.read", error)
    return data?.[0] ? toCycle(data[0]) : null
  }

  return {
    listItems,
    listEssentialPeriods,
    readCycle,

    async readDay({ localDate, previousDate }) {
      const [items, periods, cycle, checkins, uses, closures, trained] =
        await Promise.all([
          listItems(),
          listEssentialPeriods(),
          readCycle(),
          database
            .from("routine_checkins")
            .select(checkinColumns)
            .eq("local_date", localDate),
          database
            .from("urge_events")
            .select("item_id")
            .eq("local_date", localDate)
            .eq("outcome", "used"),
          database
            .from("day_closures")
            .select("local_date,before_text,first_tomorrow,screen_minutes")
            .in("local_date", [previousDate, localDate]),
          database.rpc("routine_trained_on", { p_date: localDate }),
        ])
      check("checkins.list", checkins.error)
      check("uses.list", uses.error)
      check("closures.list", closures.error)
      check("training.read", trained.error)
      return {
        items,
        periods,
        cycle,
        checkins: (checkins.data ?? []).map(toCheckin),
        useItemIds: (uses.data ?? []).map(
          (row: { item_id: string | null }) => row.item_id
        ),
        closures: (closures.data ?? []).map(toClosure),
        trained: trained.data === true,
      }
    },

    async insertItem({ position, ...fields }) {
      const { data, error } = await database
        .from("routine_items")
        .insert({ ...toItemColumns(fields), position })
        .select("id")
        .single()
      check("items.insert", error)
      return { id: String(data?.id) }
    },

    async updateItem(itemId, fields) {
      const { error } = await database
        .from("routine_items")
        .update(toItemColumns(fields))
        .eq("id", itemId)
      check("items.update", error)
    },

    async setItemPosition(itemId, position) {
      const { error } = await database
        .from("routine_items")
        .update({ position })
        .eq("id", itemId)
      check("items.position", error)
    },

    async archiveItem(itemId) {
      const { error } = await database
        .from("routine_items")
        .update({ active: false })
        .eq("id", itemId)
      check("items.archive", error)
    },

    async openEssentialPeriod(itemId, validFrom) {
      const { error } = await database
        .from("routine_essentials")
        .insert({ item_id: itemId, valid_from: validFrom })
      check("essentials.open", error)
    },

    async setEssentialPeriodEnd(periodId, validUntil) {
      const { error } = await database
        .from("routine_essentials")
        .update({ valid_until: validUntil })
        .eq("id", periodId)
      check("essentials.end", error)
    },

    async readCheckin(itemId, localDate) {
      const { data, error } = await database
        .from("routine_checkins")
        .select(checkinColumns)
        .eq("item_id", itemId)
        .eq("local_date", localDate)
      check("checkins.read", error)
      return data?.[0] ? toCheckin(data[0]) : null
    },

    async addCheckin(itemId, localDate) {
      const { error } = await database
        .from("routine_checkins")
        .upsert(
          { item_id: itemId, local_date: localDate },
          { onConflict: "item_id,local_date", ignoreDuplicates: true }
        )
      check("checkins.add", error)
    },

    async saveCheckin({ itemId, localDate, minutes, outcome }) {
      const { error } = await database.from("routine_checkins").upsert(
        {
          item_id: itemId,
          local_date: localDate,
          minutes,
          outcome_tag: outcome,
        },
        { onConflict: "item_id,local_date" }
      )
      check("checkins.save", error)
    },

    async deleteCheckin(itemId, localDate) {
      const { error } = await database
        .from("routine_checkins")
        .delete()
        .eq("item_id", itemId)
        .eq("local_date", localDate)
      check("checkins.delete", error)
    },

    async insertUse({ itemId, localDate, trigger, note }) {
      const { data, error } = await database
        .from("urge_events")
        .insert({
          item_id: itemId,
          local_date: localDate,
          source: "log",
          outcome: "used",
          trigger_tag: trigger,
          note,
        })
        .select("id")
        .single()
      check("uses.insert", error)
      return { eventId: String(data?.id) }
    },

    async deleteUse(eventId) {
      const { error } = await database
        .from("urge_events")
        .delete()
        .eq("id", eventId)
      check("uses.delete", error)
    },

    async saveClosure({
      localDate,
      beforeText,
      firstTomorrow,
      screenMinutes,
    }) {
      const { error } = await database.from("day_closures").upsert(
        {
          owner_id: ownerId,
          local_date: localDate,
          before_text: beforeText,
          first_tomorrow: firstTomorrow,
          screen_minutes: screenMinutes,
        },
        { onConflict: "owner_id,local_date" }
      )
      check("closures.save", error)
    },

    async insertCycle(startedOn) {
      const { error } = await database
        .from("journey_cycles")
        .insert({ started_on: startedOn })
      check("cycle.insert", error)
    },

    async updateCycleStart(cycleId, startedOn) {
      const { error } = await database
        .from("journey_cycles")
        .update({ started_on: startedOn })
        .eq("id", cycleId)
      check("cycle.update", error)
    },
  }
}
