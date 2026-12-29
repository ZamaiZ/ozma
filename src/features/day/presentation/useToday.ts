import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useToast } from '../../../shared/overlay/Toast'
import type { Which } from '../application/dayService'
import { DayError } from '../application/ports'
import type { Trigger } from '../domain/item'
import { withCheck, withUses, type Row, type TodayView } from '../domain/today'
import { useDay } from './context'

type State = { status: 'loading' | 'error' } | { status: 'ready'; view: TodayView }

export const failure = (error: unknown) => (error instanceof DayError ? error.message : 'Não foi possível salvar. Tente de novo.')

/** O dia na tela: responde ao toque na hora, grava em ordem e volta atrás se não gravar. */
export function useToday() {
  const service = useDay()
  const toast = useToast()
  const [which, setShownDay] = useState<Which>('today')
  const [state, setState] = useState<State>({ status: 'loading' })
  /** Marcas ainda não gravadas, por `dia:item`: ficam por cima de qualquer recarga. */
  const [pending, setPending] = useState<ReadonlyMap<string, boolean>>(new Map())
  const wanted = useRef<Which>('today')
  const asked = useRef(0)
  const taps = useRef(new Map<string, number>())
  const queues = useRef(new Map<string, Promise<void>>())

  const load = useCallback(async () => {
    const request = ++asked.current
    try {
      const view = await service.read(wanted.current)
      // uma resposta antiga não passa por cima de uma mais nova
      if (request === asked.current) setState({ status: 'ready', view })
    } catch {
      if (request === asked.current) setState((s) => (s.status === 'ready' ? s : { status: 'error' }))
    }
  }, [service])

  useEffect(() => {
    void load()
    return service.watch(() => void load())
  }, [service, load])

  const restart = () => {
    setState({ status: 'loading' })
    void load()
  }

  const setWhich = (next: Which) => {
    wanted.current = next
    setShownDay(next)
    restart()
  }

  const view = useMemo(() => {
    if (state.status !== 'ready') return null
    let shown = state.view
    for (const [key, done] of pending) {
      const [day, id] = key.split(':')
      if (day === shown.day) shown = withCheck(shown, id, done)
    }
    return shown
  }, [state, pending])

  function toggle(day: string, row: Row) {
    // a tela ficou aberta além da virada: gravar agora cairia num dia que não é o que se vê
    if (day !== service.dayOf(wanted.current)) {
      toast('O dia virou. Confira e toque de novo.', 'error')
      return void load()
    }
    const key = `${day}:${row.id}`
    const done = !row.done
    const tap = (taps.current.get(key) ?? 0) + 1
    taps.current.set(key, tap)
    setPending((map) => new Map(map).set(key, done))

    const write = async () => {
      try {
        await service.setDone(row.id, day, done)
        setState((s) => (s.status === 'ready' && s.view.day === day ? { status: 'ready', view: withCheck(s.view, row.id, done) } : s))
      } catch (error) {
        if (taps.current.get(key) === tap) toast(failure(error), 'error')
      }
      if (taps.current.get(key) !== tap) return // um toque mais novo ainda vai gravar
      setPending((map) => {
        const next = new Map(map)
        next.delete(key)
        return next
      })
      void load()
    }
    // as escritas da mesma linha saem uma de cada vez, na ordem dos toques
    queues.current.set(key, (queues.current.get(key) ?? Promise.resolve()).then(write))
  }

  const bump = (day: string, itemId: string, delta: number) =>
    setState((s) => (s.status === 'ready' && s.view.day === day ? { status: 'ready', view: withUses(s.view, itemId, delta) } : s))

  /** Devolve o Desfazer, ou `null` se não gravou. */
  async function logUse(day: string, itemId: string, trigger: Trigger, note: string): Promise<(() => Promise<void>) | null> {
    bump(day, itemId, 1)
    let id: string
    try {
      id = await service.logUse(itemId, day, trigger, note)
    } catch (error) {
      bump(day, itemId, -1)
      toast(failure(error), 'error')
      void load()
      return null
    }
    void load()
    return async () => {
      bump(day, itemId, -1)
      try {
        await service.undoUse(id)
      } catch (error) {
        bump(day, itemId, 1)
        toast(failure(error), 'error')
      }
      void load()
    }
  }

  return { logUse, state: view ? { status: 'ready' as const, view } : { status: state.status as 'loading' | 'error' }, which, setWhich, toggle, dayOf: service.dayOf, reload: load, retry: restart }
}
