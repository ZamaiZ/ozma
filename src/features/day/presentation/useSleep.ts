import { useCallback, useEffect, useRef, useState } from 'react'
import { localTime } from '../../../shared/lib/day'
import { useToast } from '../../../shared/overlay/Toast'
import type { Which } from '../application/dayService'
import { formatSlept, type SleepView } from '../domain/sleep'
import { useSleepService } from './context'
import type { SleepDraft } from './SleepSheet'
import { failure } from './useToday'

type State = { status: 'loading' | 'error' } | { status: 'ready'; view: SleepView }

export type Sleep = {
  state: State
  /** Há uma gravação a caminho: os botões esperam. */
  busy: boolean
  sleep(): void
  /** `'needs-time'` quando não há "Fui dormir" valendo: a tela pede o horário. */
  wake(): Promise<'needs-time' | void>
  save(draft: SleepDraft): Promise<boolean>
  retry(): void
}

/** O sono do dia na tela: responde ao toque na hora e volta atrás se não gravar. */
export function useSleep(day: string | null, which: Which, onStale: () => void): Sleep {
  const service = useSleepService()
  const toast = useToast()
  const [state, setState] = useState<State>({ status: 'loading' })
  /** O que se vê enquanto grava. */
  const [optimistic, setOptimistic] = useState<SleepView | null>(null)
  const [busy, setBusy] = useState(false)
  const wanted = useRef(day)
  wanted.current = day
  const asked = useRef(0)

  const load = useCallback(async () => {
    const date = wanted.current
    if (!date) return
    const request = ++asked.current
    try {
      const view = await service.read(date)
      // uma resposta antiga não passa por cima de uma mais nova
      if (request === asked.current) setState({ status: 'ready', view })
    } catch {
      if (request === asked.current) setState((s) => (s.status === 'ready' && s.view.day === date ? s : { status: 'error' }))
    }
  }, [service])

  useEffect(() => service.watch(() => void load()), [service, load])
  useEffect(() => void load(), [day, load])

  const view = optimistic?.day === day ? optimistic : state.status === 'ready' && state.view.day === day ? state.view : null

  /** Grava, recarrega e, se o dia já virou, pede a tela inteira de novo. `null` se não gravou. */
  async function run<T>(write: () => Promise<T>, shown?: SleepView): Promise<{ value: T } | null> {
    setBusy(true)
    if (shown) setOptimistic(shown)
    try {
      const value = await write()
      if (shown) setState({ status: 'ready', view: shown })
      return { value }
    } catch (error) {
      toast(failure(error), 'error')
      return null
    } finally {
      await load()
      setOptimistic(null)
      setBusy(false)
      // o que vale no sono é o instante: grava assim mesmo e a tela passa para o dia novo
      if (day !== service.dayOf(which)) onStale()
    }
  }

  function sleep() {
    if (!view) return
    const at = service.now()
    const open = { id: view.open?.id ?? '', sleptAt: at.toISOString(), wokeAt: null }
    void run(() => service.sleep(), { ...view, open, action: 'wake' }).then((done) => {
      if (done) toast(`Boa noite. ${localTime(at)}`, undefined, { label: 'Desfazer', run: () => void run(done.value) })
    })
  }

  async function wake() {
    if (!view) return
    const wokeAt = service.now().toISOString()
    const shown: SleepView | undefined = view.open ? { ...view, open: null, night: { ...view.open, wokeAt }, action: 'sleep' } : undefined
    const done = await run(() => service.wake(), shown)
    if (!done) return
    if (!done.value) return 'needs-time' as const
    const { minutes, undo } = done.value
    toast(`Bom dia. ${formatSlept(minutes)} de sono.`, undefined, { label: 'Desfazer', run: () => void run(undo) })
  }

  async function save(draft: SleepDraft) {
    if (!view) return false
    const done = await run(() => {
      if (draft.mode === 'targets') return service.saveTargets({ sleep: draft.sleep || null, wake: draft.wake || null })
      if (!draft.woke && view.open) return service.saveOpen(draft.slept)
      return service.saveNight(draft.date, draft.slept, draft.woke, draft.closing)
    })
    return !!done
  }

  const retry = () => {
    setState({ status: 'loading' })
    void load()
  }

  return { state: view ? { status: 'ready', view } : { status: state.status === 'error' ? 'error' : 'loading' }, busy, sleep, wake, save, retry }
}
