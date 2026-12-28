import type {
  CloseDayInput,
  DayChoice,
  ItemInput,
  LogUseInput,
  MoveItemInput,
  OnboardingInput,
  SetDoneInput,
  SetEssentialInput,
} from "../contracts"
import { addDays, toLocalDate } from "../day"
import { RoutineError } from "../errors"
import { planEssentialChange } from "../essentials"
import { FOCUS_MINIMUM_MINUTES, mergeFocus } from "../focus"
import type {
  ItemRecord,
  RoutineRepository,
} from "../ports/routine-repository"
import {
  buildSettingsView,
  buildTodayView,
  canSwap,
  compareItems,
} from "../views"

function nextPosition(items: readonly ItemRecord[]) {
  return items.reduce((max, item) => Math.max(max, item.position), -1) + 1
}

export function createRoutineService(
  repository: RoutineRepository,
  clock: () => Date = () => new Date()
) {
  const today = () => toLocalDate(clock())

  function assertEditable(localDate: string) {
    const current = today()
    if (localDate !== current && localDate !== addDays(current, -1))
      throw new RoutineError("Só dá para editar hoje e ontem.", "date")
  }

  async function setEssential(input: SetEssentialInput) {
    const periods = await repository.listEssentialPeriods()
    const change = planEssentialChange(periods, input, today())
    if (change.type === "open")
      await repository.openEssentialPeriod(change.itemId, change.validFrom)
    if (change.type === "reopen")
      await repository.setEssentialPeriodEnd(change.periodId, null)
    if (change.type === "close")
      await repository.setEssentialPeriodEnd(change.periodId, change.validUntil)
  }

  async function setCycleStart(startedOn: string) {
    const cycle = await repository.readCycle()
    if (cycle) await repository.updateCycleStart(cycle.id, startedOn)
    else await repository.insertCycle(startedOn)
  }

  return {
    async readToday(day: DayChoice) {
      const current = today()
      const localDate = day === "today" ? current : addDays(current, -1)
      const records = await repository.readDay({
        localDate,
        previousDate: addDays(localDate, -1),
      })
      return buildTodayView(records, localDate, day === "today")
    },

    async readSettings() {
      const [items, periods, cycle] = await Promise.all([
        repository.listItems(),
        repository.listEssentialPeriods(),
        repository.readCycle(),
      ])
      return buildSettingsView({ items, periods, cycle }, today())
    },

    async setDone(input: SetDoneInput) {
      assertEditable(input.localDate)
      const { itemId, localDate, done, minutes, outcome } = input
      if (!done) return repository.deleteCheckin(itemId, localDate)
      if (minutes === undefined)
        return repository.addCheckin(itemId, localDate)
      if (minutes < FOCUS_MINIMUM_MINUTES)
        throw new RoutineError(
          `Menos de ${FOCUS_MINIMUM_MINUTES} min não marca.`,
          "invalid"
        )
      const previous = await repository.readCheckin(itemId, localDate)
      return repository.saveCheckin({
        itemId,
        localDate,
        ...mergeFocus(previous, { minutes, outcome: outcome ?? null }),
      })
    },

    async logUse(input: LogUseInput) {
      assertEditable(input.localDate)
      return repository.insertUse({
        itemId: input.itemId,
        localDate: input.localDate,
        trigger: input.trigger,
        note: input.note ?? null,
      })
    },

    removeUse(eventId: string) {
      return repository.deleteUse(eventId)
    },

    async closeDay(input: CloseDayInput) {
      assertEditable(input.localDate)
      return repository.saveClosure(input)
    },

    async saveItem({ id, ...fields }: ItemInput) {
      if (id) {
        await repository.updateItem(id, fields)
        return { id }
      }
      const position = nextPosition(await repository.listItems())
      return repository.insertItem({ ...fields, position })
    },

    setEssential,
    setCycleStart,

    async archiveItem(itemId: string) {
      await setEssential({ itemId, essential: false })
      await repository.archiveItem(itemId)
    },

    async moveItem({ itemId, direction }: MoveItemInput) {
      const items = (await repository.listItems())
        .filter((item) => item.active)
        .sort(compareItems)
      const index = items.findIndex((item) => item.id === itemId)
      if (index < 0) return
      const current = items[index]
      const neighbor = items[index + (direction === "up" ? -1 : 1)]
      if (!neighbor || !canSwap(current, neighbor)) return
      await repository.setItemPosition(current.id, neighbor.position)
      await repository.setItemPosition(neighbor.id, current.position)
    },

    async completeOnboarding({ essentials, reduce }: OnboardingInput) {
      const existing = await repository.listItems()
      if (existing.length > 0)
        throw new RoutineError(
          "O primeiro cadastro já foi feito. Recarregue a página.",
          "invalid"
        )
      let position = 0
      for (const essential of essentials) {
        const { id } = await repository.insertItem({
          ...essential,
          kind: "do",
          nickname: null,
          position: position++,
        })
        await setEssential({ itemId: id, essential: true })
      }
      for (const item of reduce) {
        await repository.insertItem({
          ...item,
          kind: "reduce",
          block: null,
          time: null,
          feature: null,
          position: position++,
        })
      }
      if (!(await repository.readCycle())) await setCycleStart(today())
    },
  }
}

export type RoutineService = ReturnType<typeof createRoutineService>
