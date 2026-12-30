import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useToast } from '../../../shared/overlay/Toast'
import { DayError } from '../../day/application/ports'
import type { Which } from '../../day/application/writable'
import type { MealDay, MealService } from '../application/mealService'
import { checkOffMenu, chosen, dayMeals, dishOf, offLog, unmarked, type Meal, type MealLog, type OffMenu } from '../domain/meals'
import type { Choice, Menu, Slot } from '../domain/menu'
import { useMealContext } from './context'
import { applied, type Entry } from './outbox'

type State = { status: 'loading' | 'error' } | { status: 'ready'; which: Which; service: MealService; data: MealDay }
export type Meals = {
  state: { status: 'loading' | 'error' } | { status: 'ready'; day: string; menu: Menu; meals: Meal[] }
  /** As quatro devolvem o Desfazer, ou `null` se não gravaram nada. */
  eat(slot: Slot, choice?: Choice): (() => void) | null
  uneat(slot: Slot): (() => void) | null
  choose(slot: Slot, choice: Choice): (() => void) | null
  off(slot: Slot, input: OffMenu): (() => void) | null
  reset(): void
  retry(): void
}

const failure = (error: unknown) => (error instanceof DayError ? error.message : 'Não foi possível salvar. Tente de novo.')

/** As refeições do dia na tela: respondem ao toque na hora, gravam em ordem e voltam atrás se não gravar. */
export function useMeals(which: Which): Meals {
  const { service: getService, outbox } = useMealContext()
  const toast = useToast()
  const [state, setState] = useState<State>({ status: 'loading' })
  const [pending, setPending] = useState(outbox.pending)
  const [service, setService] = useState<MealService | null>(null)
  const wanted = useRef(which)
  wanted.current = which
  const asked = useRef(0)

  const load = useCallback(async () => {
    const request = ++asked.current
    const shown = wanted.current
    try {
      const service = await getService()
      setService(service)
      const data = await service.read(service.dayOf(shown))
      // uma resposta antiga não passa por cima de uma mais nova
      if (request === asked.current) setState({ status: 'ready', which: shown, service, data })
    } catch {
      if (request === asked.current) setState((s) => (s.status === 'ready' && s.which === shown ? s : { status: 'error' }))
    }
  }, [getService])

  // segue o serviço, não a montagem: se ele só chega no "Tentar de novo", a escuta começa ali
  useEffect(() => service?.watch(() => void load()), [service, load])
  useEffect(() => void load(), [which, load])
  useEffect(() => {
    setPending(outbox.pending()) // pode ter mudado entre o desenho e a escuta
    return outbox.on(({ pending, settled }) => {
      setPending(pending)
      if (!settled) return
      setState((s) => (s.status === 'ready' && s.data.day === settled.day ? { ...s, data: { ...s.data, logs: applied(s.data.logs, settled.entries) } } : s))
      // também descarta a leitura que tenha saído antes da gravação
      void load()
    })
  }, [outbox, load])

  const view = useMemo(() => {
    if (state.status !== 'ready' || state.which !== which) return null
    const { day, menu } = state.data
    const waiting = [...pending].filter(([key]) => key.startsWith(`${day}:`)).map(([, entry]) => entry)
    const logs = applied(state.data.logs, waiting)
    return { day, menu, logs, meals: dayMeals(menu, day, logs), service: state.service }
  }, [state, pending, which])

  type View = NonNullable<typeof view>

  const write = (day: string, entries: Entry[], send: () => Promise<void>) => outbox.write(day, entries, send, (error) => toast(failure(error), 'error'))

  const put = ({ day, service }: View, slot: Slot, log: MealLog | null) => write(day, [{ slot, log }], () => (log ? service.save(day, log) : service.remove(day, slot)))

  /** A tela ficou aberta além da virada: gravar agora cairia num dia que não é o que se vê. */
  function current() {
    if (!view) return null
    if (view.day === view.service.dayOf(which)) return view
    toast('O dia virou. Confira e toque de novo.', 'error')
    void load()
    return null
  }

  const logOf = (shown: View, slot: Slot) => shown.logs.find((l) => l.slot === slot) ?? null

  /** Grava e devolve como voltar ao que era. */
  function replace(shown: View, slot: Slot, log: MealLog) {
    const before = logOf(shown, slot)
    put(shown, slot, log)
    return () => put(shown, slot, before)
  }

  return {
    state: view ? { status: 'ready', day: view.day, menu: view.menu, meals: view.meals } : { status: state.status === 'error' ? 'error' : 'loading' },

    eat(slot, choice) {
      const shown = current()
      const pick = choice ?? shown?.meals.find((m) => m.slot === slot)?.choice
      if (!shown || !pick || !dishOf(shown.menu, pick)) return null
      return replace(shown, slot, chosen(shown.menu, slot, pick, shown.service.instant()))
    },

    uneat(slot) {
      const shown = current()
      const log = shown && logOf(shown, slot)
      if (!shown || !log?.eatenAt) return null
      put(shown, slot, unmarked(log))
      return () => put(shown, slot, log)
    },

    choose(slot, choice) {
      const shown = current()
      if (!shown) return null
      // trocar uma já marcada substitui o registro, e ela continua marcada
      return replace(shown, slot, chosen(shown.menu, slot, choice, logOf(shown, slot)?.eatenAt ?? null))
    },

    off(slot, input) {
      const shown = current()
      if (!shown || checkOffMenu(input)) return null
      return replace(shown, slot, offLog(slot, input, shown.service.instant()))
    },

    reset() {
      const shown = current()
      const swapped = shown?.logs.filter((l) => !l.eatenAt) ?? []
      if (shown && swapped.length) write(shown.day, swapped.map((l) => ({ slot: l.slot, log: null })), () => shown.service.reset(shown.day))
    },

    retry() {
      setState({ status: 'loading' })
      void load()
    },
  }
}
