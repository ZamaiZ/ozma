import { addDays, appDay } from '../../../shared/lib/day'
import { essentialsFull, essentialSlots, MAX_ESSENTIALS, planEssentialChange, type EssentialChange, type Period } from '../domain/essentials'
import { buildHistory, type History } from '../domain/history'
import { checkItem, compareItems, type Item, type ItemDraft, type Trigger } from '../domain/item'
import { reorderPositions } from '../domain/order'
import { buildToday, type TodayView } from '../domain/today'
import { DayError, type DayRepository } from './ports'

export type Which = 'today' | 'yesterday'
/** Na edição, `essential` vale daqui em diante (período em aberto); `change` é a troca que só vale amanhã. */
export type EditItem = Item & { essential: boolean; change: 'enters' | 'leaves' | null }
/** Um item da gaveta de criação. `key` é o que volta em `saved`. */
export type NewEntry = { key: string; draft: ItemDraft; essential: boolean }
export type BulkResult = { saved: string[]; error: unknown; tomorrow: boolean }
export type DayService = ReturnType<typeof createDayService>

const full = () => new DayError(`São no máximo ${MAX_ESSENTIALS} essenciais.`)

function clean(draft: ItemDraft): ItemDraft {
  const problem = checkItem(draft)
  if (problem) throw new DayError(problem)
  const title = draft.title.trim()
  return draft.kind === 'reduce'
    ? { kind: 'reduce', title, nickname: draft.nickname!.trim(), block: null, time: null }
    : { kind: 'do', title, nickname: null, block: draft.block, time: draft.time || null }
}

export function createDayService(repo: DayRepository, now: () => Date) {
  const today = () => appDay(now())
  const dayOf = (which: Which) => (which === 'today' ? today() : addDays(today(), -1))

  function writable(day: string) {
    const current = today()
    if (day !== current && day !== addDays(current, -1)) throw new DayError('Só dá para editar hoje e ontem.')
  }

  const nextPosition = (items: Item[]) => items.reduce((max, i) => Math.max(max, i.position + 1), 0)

  async function apply(change: EssentialChange) {
    if (change.type === 'open') await repo.openPeriod(change.itemId, change.validFrom)
    else if (change.type === 'reopen') await repo.setPeriodEnd(change.periodId, null)
    else if (change.type === 'close') await repo.setPeriodEnd(change.periodId, change.validUntil)
  }

  /** Cria um item já essencial; se o período não gravar, o item não fica pela metade. */
  async function addEssential(item: ItemDraft & { position: number }, from: string) {
    const id = await repo.addItem(item)
    try {
      await repo.openPeriod(id, from)
    } catch (error) {
      await repo.removeItem(id).catch(() => {})
      throw error
    }
  }

  return {
    /** O dia que "Hoje" ou "Ontem" significa agora; vira às 04:00. */
    dayOf,

    async read(which: Which): Promise<TodayView> {
      const day = dayOf(which)
      return buildToday(await repo.read(day), day)
    },

    async list(): Promise<EditItem[]> {
      const [items, periods] = await Promise.all([repo.items(), repo.periods()])
      const day = today()
      const tomorrow = addDays(day, 1)
      return items
        .filter((i) => i.active)
        .sort(compareItems)
        .map((i) => {
          const own = periods.filter((p) => p.itemId === i.id)
          const open = own.find((p) => p.validUntil === null)
          const leaving = !open && own.some((p) => p.validFrom <= day && p.validUntil === tomorrow)
          return { ...i, essential: !!open, change: open && open.validFrom > day ? ('enters' as const) : leaving ? ('leaves' as const) : null }
        })
    },

    async setDone(itemId: string, day: string, done: boolean): Promise<void> {
      writable(day)
      await (done ? repo.check(itemId, day) : repo.uncheck(itemId, day))
    },

    async logUse(itemId: string, day: string, trigger: Trigger, note: string): Promise<string> {
      writable(day)
      const text = note.trim()
      if (text.length > 500) throw new DayError('Use até 500 caracteres.')
      return repo.addUse({ itemId, day, trigger, note: text || null })
    },

    undoUse: (id: string): Promise<void> => repo.removeUse(id),

    /** Edição. Devolve `'tomorrow'` quando a troca de essencial só vale a partir de amanhã. */
    async saveItem(id: string, draft: ItemDraft, essential: boolean): Promise<'tomorrow' | null> {
      const item = clean(draft)
      const periods = await repo.periods()
      const day = today()
      const change = planEssentialChange(periods, { itemId: id, essential: essential && item.kind === 'do' }, day)

      // o limite é conferido antes de gravar qualquer coisa
      if (change.type === 'open' && essentialsFull(periods, change.validFrom)) throw full()
      if (change.type === 'reopen' && essentialsFull(periods.filter((p: Period) => p.id !== change.periodId), addDays(day, 1))) throw full()

      await repo.updateItem(id, item)
      await apply(change)

      const later = (change.type === 'open' && change.validFrom > day) || (change.type === 'close' && change.validUntil > day)
      return later ? 'tomorrow' : null
    },

    /** Tira das telas sem apagar o histórico. Devolve o Desfazer. */
    async archive(itemId: string): Promise<() => Promise<void>> {
      const change = planEssentialChange(await repo.periods(), { itemId, essential: false }, today())
      await apply(change)
      await repo.updateItem(itemId, { active: false })
      return async () => {
        await repo.updateItem(itemId, { active: true })
        if (change.type === 'close') await repo.setPeriodEnd(change.periodId, null)
      }
    },

    /**
     * Cria vários de uma vez. Nome, apelido e vagas são conferidos antes da primeira gravação;
     * se a rede cair no meio, `saved` diz o que já foi.
     */
    async saveMany(entries: NewEntry[]): Promise<BulkResult> {
      const clear = entries.map((e) => ({ key: e.key, item: clean(e.draft), essential: e.essential && e.draft.kind === 'do' }))
      const [existing, periods] = await Promise.all([repo.items(), repo.periods()])
      const day = today()
      const change = planEssentialChange(periods, { itemId: '', essential: true }, day)
      const from = change.type === 'open' ? change.validFrom : day
      if (clear.filter((e) => e.essential).length > essentialSlots(periods, from)) throw full()

      const result: BulkResult = { saved: [], error: null, tomorrow: false }
      let position = nextPosition(existing)
      for (const { key, item, essential } of clear) {
        try {
          if (essential) await addEssential({ ...item, position: position++ }, from)
          else await repo.addItem({ ...item, position: position++ })
        } catch (error) {
          result.error = error
          break
        }
        result.saved.push(key)
        result.tomorrow ||= essential && from > day
      }
      return result
    },

    /** A ordem escolhida à mão, para itens sem horário. */
    async reorder(ids: string[]): Promise<void> {
      for (const { id, position } of reorderPositions(await repo.items(), ids)) await repo.updateItem(id, { position })
    },

    async history({ id, kind }: Pick<Item, 'id' | 'kind'>): Promise<History> {
      const { createdAt, checks, uses } = await repo.history(id)
      return buildHistory(kind, { since: appDay(new Date(createdAt)), checks, uses }, today())
    },

    watch: (onChange: () => void) => repo.watch(onChange),
  }
}
