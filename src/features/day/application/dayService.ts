import { addDays, appDay } from '../../../shared/lib/day'
import { essentialIdsOn, essentialsFull, MAX_ESSENTIALS, planEssentialChange, type EssentialChange, type Period } from '../domain/essentials'
import { checkItem, compareItems, type Item, type ItemDraft, type Trigger } from '../domain/item'
import { buildToday, type TodayView } from '../domain/today'
import { DayError, type DayRepository } from './ports'

export type Which = 'today' | 'yesterday'
/** Na edição, `essential` vale daqui em diante (período em aberto). */
export type EditItem = Item & { essential: boolean }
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
      const open = new Set(periods.filter((p) => p.validUntil === null).map((p) => p.itemId))
      return items.filter((i) => i.active).sort(compareItems).map((i) => ({ ...i, essential: open.has(i.id) }))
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

    /** Devolve `'tomorrow'` quando a troca de essencial só vale a partir de amanhã. */
    async saveItem(id: string | null, draft: ItemDraft, essential: boolean): Promise<'tomorrow' | null> {
      const item = clean(draft)
      const [items, periods] = await Promise.all([repo.items(), repo.periods()])
      const day = today()
      const change = planEssentialChange(periods, { itemId: id ?? '', essential: essential && item.kind === 'do' }, day)

      // o limite é conferido antes de gravar qualquer coisa
      if (change.type === 'open' && essentialsFull(periods, change.validFrom)) throw full()
      if (change.type === 'reopen' && essentialsFull(periods.filter((p: Period) => p.id !== change.periodId), addDays(day, 1))) throw full()

      if (id) {
        await repo.updateItem(id, item)
        await apply(change)
      } else if (change.type === 'open') {
        await addEssential({ ...item, position: nextPosition(items) }, change.validFrom)
      } else {
        await repo.addItem({ ...item, position: nextPosition(items) })
      }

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

    /** Primeiro acesso: os itens escolhidos já são essenciais hoje. */
    async start(drafts: ItemDraft[]): Promise<void> {
      const items = drafts.map(clean)
      const [existing, periods] = await Promise.all([repo.items(), repo.periods()])
      const day = today()
      if (essentialIdsOn(periods, day).size + items.length > MAX_ESSENTIALS) throw full()
      let position = nextPosition(existing)
      for (const [index, item] of items.entries()) {
        try {
          await addEssential({ ...item, position: position++ }, day)
        } catch (error) {
          if (index === 0) throw error
          throw new DayError('Só parte foi salva. O que faltou dá para adicionar em Editar.')
        }
      }
    },

    watch: (onChange: () => void) => repo.watch(onChange),
  }
}
