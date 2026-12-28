import type {
  DayBlock,
  DayClosure,
  FocusOutcome,
  ItemFeature,
  ItemKind,
  TriggerTag,
} from "../contracts"
import type { EssentialPeriod } from "../essentials"

export type ItemRecord = {
  id: string
  kind: ItemKind
  title: string
  nickname: string | null
  block: DayBlock | null
  time: string | null
  feature: ItemFeature | null
  position: number
  active: boolean
}

export type ItemFields = Omit<ItemRecord, "id" | "active" | "position">

export type CheckinRecord = {
  itemId: string
  minutes: number | null
  outcome: FocusOutcome | null
}

export type ClosureRecord = DayClosure & { localDate: string }

export type CycleRecord = {
  id: string
  startedOn: string
  lengthDays: number
}

export type DayRecords = {
  items: ItemRecord[]
  periods: EssentialPeriod[]
  checkins: CheckinRecord[]
  /** Um item por uso registrado no dia. */
  useItemIds: (string | null)[]
  closures: ClosureRecord[]
  cycle: CycleRecord | null
  trained: boolean
}

export interface RoutineRepository {
  /** `closures` cobre `localDate` e `previousDate`. */
  readDay(input: {
    localDate: string
    previousDate: string
  }): Promise<DayRecords>

  listItems(): Promise<ItemRecord[]>
  insertItem(item: ItemFields & { position: number }): Promise<{ id: string }>
  updateItem(itemId: string, fields: ItemFields): Promise<void>
  setItemPosition(itemId: string, position: number): Promise<void>
  archiveItem(itemId: string): Promise<void>

  listEssentialPeriods(): Promise<EssentialPeriod[]>
  openEssentialPeriod(itemId: string, validFrom: string): Promise<void>
  setEssentialPeriodEnd(
    periodId: string,
    validUntil: string | null
  ): Promise<void>

  readCheckin(itemId: string, localDate: string): Promise<CheckinRecord | null>
  /** Cria a marcação se não houver; não altera uma existente. */
  addCheckin(itemId: string, localDate: string): Promise<void>
  saveCheckin(checkin: CheckinRecord & { localDate: string }): Promise<void>
  deleteCheckin(itemId: string, localDate: string): Promise<void>

  insertUse(use: {
    itemId: string
    localDate: string
    trigger: TriggerTag
    note: string | null
  }): Promise<{ eventId: string }>
  deleteUse(eventId: string): Promise<void>

  saveClosure(closure: ClosureRecord): Promise<void>

  readCycle(): Promise<CycleRecord | null>
  insertCycle(startedOn: string): Promise<void>
  updateCycleStart(cycleId: string, startedOn: string): Promise<void>
}
