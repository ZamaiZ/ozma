import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useToast } from '../../../shared/overlay/Toast'
import type { Which } from '../application/dayService'
import { dayGoal, type WaterDay, type WaterLog, type WaterSettings } from '../domain/water'
import { useWaterService } from './context'
import { failure } from './useToday'

type State = { status: 'loading' | 'error' } | { status: 'ready'; view: WaterDay }
/** Ainda não confirmado pelo banco, por id: o lançamento novo, ou `null` para uma retirada. */
type Entry = (WaterLog & { day: string }) | null

export type Water = {
  state: State
  /** Devolve o Desfazer daquele lançamento, ou `null` se não lançou. */
  add(ml: number): (() => void) | null
  /** Tira o último lançamento do dia mostrado. */
  undo(): void
  save(settings: WaterSettings): Promise<boolean>
  retry(): void
}

/** A água do dia na tela: responde ao toque na hora, grava em ordem e volta atrás se não gravar. */
export function useWater(day: string | null, which: Which, onStale: () => void): Water {
  const service = useWaterService()
  const toast = useToast()
  const [state, setState] = useState<State>({ status: 'loading' })
  /** Fica por cima do que veio do banco: uma recarga no meio da gravação não conta duas vezes. */
  const [pending, setPending] = useState<ReadonlyMap<string, Entry>>(new Map())
  const wanted = useRef(day)
  wanted.current = day
  const asked = useRef(0)
  const queue = useRef(Promise.resolve())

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

  const view = useMemo(() => {
    if (state.status !== 'ready' || state.view.day !== day) return null
    const kept = state.view.logs.filter((l) => pending.get(l.id) !== null)
    const added = [...pending.values()].filter((p): p is NonNullable<Entry> => p?.day === day && !kept.some((l) => l.id === p.id))
    return { ...state.view, logs: [...kept, ...added] }
  }, [state, pending, day])

  /** As gravações saem uma de cada vez, na ordem dos toques. */
  function write(id: string, entry: Entry, send: () => Promise<void>, confirm: (saved: WaterDay) => WaterLog[]) {
    setPending((map) => new Map(map).set(id, entry))
    queue.current = queue.current.then(async () => {
      try {
        await send()
        setState((s) => (s.status === 'ready' ? { status: 'ready', view: { ...s.view, logs: confirm(s.view) } } : s))
      } catch (error) {
        toast(failure(error), 'error')
      }
      setPending((map) => {
        if (map.get(id) !== entry) return map // um toque mais novo sobre o mesmo lançamento ainda vai gravar
        const next = new Map(map)
        next.delete(id)
        return next
      })
      void load()
    })
  }

  const remove = (date: string, id: string) =>
    write(
      id,
      null,
      () => service.remove(date, id),
      (saved) => saved.logs.filter((l) => l.id !== id),
    )

  /** A tela ficou aberta além da virada: gravar agora cairia num dia que não é o que se vê. */
  function stale() {
    if (day === service.dayOf(which)) return false
    toast('O dia virou. Confira e toque de novo.', 'error')
    onStale()
    return true
  }

  function add(ml: number) {
    if (!view || stale()) return null
    const date = view.day
    const log = { id: crypto.randomUUID(), ml, goalMl: dayGoal(view, which === 'today') }
    write(
      log.id,
      { ...log, day: date },
      () => service.add(date, log),
      (saved) => (saved.day === date ? [...saved.logs.filter((l) => l.id !== log.id), log] : saved.logs),
    )
    return () => remove(date, log.id)
  }

  function undo() {
    if (!view || stale()) return
    const last = view.logs.at(-1)
    if (last) remove(view.day, last.id)
  }

  async function save(settings: WaterSettings) {
    try {
      await service.saveSettings(settings)
    } catch (error) {
      toast(failure(error), 'error')
      return false
    }
    setState((s) => (s.status === 'ready' ? { status: 'ready', view: { ...s.view, settings } } : s))
    void load()
    return true
  }

  const retry = () => {
    setState({ status: 'loading' })
    void load()
  }

  return { state: view ? { status: 'ready', view } : { status: state.status === 'error' ? 'error' : 'loading' }, add, undo, save, retry }
}
