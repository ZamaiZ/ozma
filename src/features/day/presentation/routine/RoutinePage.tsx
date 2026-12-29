import { useCallback, useEffect, useRef, useState } from 'react'
import { FaPlus } from 'react-icons/fa6'
import { Reveal } from '../../../../shared/motion/Reveal'
import { useToast } from '../../../../shared/overlay/Toast'
import type { EditItem } from '../../application/dayService'
import { MAX_ESSENTIALS } from '../../domain/essentials'
import { compareItems } from '../../domain/item'
import { reorderPositions } from '../../domain/order'
import { BLOCKS } from '../blocks'
import { useDay } from '../context'
import type { Group } from '../groups'
import { failure } from '../useToday'
import Composer from './Composer'
import { ItemDetail } from './ItemDetail'
import { ItemEditor } from './ItemEditor'
import { Rows } from './Rows'
import '../day.css'
import './routine.css'

/** Espera o arraste assentar antes de gravar a ordem. */
const SETTLE = 500

export default function RoutinePage() {
  const service = useDay()
  const toast = useToast()
  const [items, setItems] = useState<EditItem[] | null>(null)
  const [broken, setBroken] = useState(false)
  const [detail, setDetail] = useState<{ id: string; open: boolean } | null>(null)
  const [editor, setEditor] = useState<{ visit: number; item: EditItem; open: boolean } | null>(null)
  const [composer, setComposer] = useState<{ visit: number; group: Group; open: boolean } | null>(null)
  const asked = useRef(0)
  const removing = useRef(new Set<string>())
  const moves = useRef(new Map<string, { ids: string[]; timer: number }>())

  const load = useCallback(async () => {
    const request = ++asked.current
    try {
      const list = await service.list()
      if (request !== asked.current) return
      setItems(list)
      setBroken(false)
    } catch {
      if (request === asked.current) setBroken(true)
    }
  }, [service])

  useEffect(() => {
    void load()
    return service.watch(() => void load())
  }, [service, load])

  const persist = useCallback(
    (key: string) => {
      const move = moves.current.get(key)
      if (!move) return
      moves.current.delete(key)
      window.clearTimeout(move.timer)
      void service.reorder(move.ids).then(load, (error) => {
        toast(failure(error), 'error')
        void load()
      })
    },
    [service, load, toast],
  )

  // saiu da tela no meio do arraste: a ordem é gravada mesmo assim
  useEffect(() => () => [...moves.current.keys()].forEach(persist), [persist])

  function reorder(key: string, ids: string[]) {
    setItems((list) => {
      if (!list) return list
      const moved = new Map(reorderPositions(list, ids).map((p) => [p.id, p.position]))
      return list.map((i) => ({ ...i, position: moved.get(i.id) ?? i.position })).sort(compareItems)
    })
    window.clearTimeout(moves.current.get(key)?.timer)
    moves.current.set(key, { ids, timer: window.setTimeout(() => persist(key), SETTLE) })
  }

  async function remove(item: EditItem) {
    // um segundo toque arquivaria de novo, e o Desfazer dele não reabriria o essencial
    if (removing.current.has(item.id)) return
    removing.current.add(item.id)
    setDetail((d) => d && { ...d, open: false })
    setItems((list) => list && list.filter((i) => i.id !== item.id))
    let undo: () => Promise<void>
    try {
      undo = await service.archive(item.id)
    } catch (error) {
      removing.current.delete(item.id)
      toast(failure(error), 'error')
      return void load()
    }
    void load().then(() => removing.current.delete(item.id))
    // um essencial de hoje continua em Hoje até a virada do dia
    const stays = item.essential && (await service.read('today').then((v) => v.essentials.some((r) => r.id === item.id), () => false))
    toast(stays ? 'Removido. Sai de Hoje amanhã.' : 'Removido.', undefined, {
      label: 'Desfazer',
      run: () => void undo().then(load, (error) => (toast(failure(error), 'error'), load())),
    })
  }

  const openComposer = (group: Group) => setComposer((c) => ({ visit: (c?.visit ?? 0) + 1, group, open: true }))

  // o item aberto continua na tela durante a saída, mesmo depois de excluído
  const found = items?.find((i) => i.id === detail?.id) ?? null
  const last = useRef<EditItem | null>(null)
  if (found) last.current = found
  const shown = found ?? (last.current?.id === detail?.id ? last.current : null)

  // excluído em outro aparelho com o detalhe aberto
  useEffect(() => {
    if (items && detail?.open && !found) setDetail((d) => d && { ...d, open: false })
  }, [items, detail, found])

  const essentials = items?.filter((i) => i.kind === 'do' && i.essential) ?? []
  const suggested = items?.filter((i) => i.kind === 'do' && !i.essential) ?? []
  const reduce = items?.filter((i) => i.kind === 'reduce') ?? []
  const open = (item: EditItem) => setDetail({ id: item.id, open: true })
  const add = (group: Group, label: string) => (
    <button type="button" className="vacancy" onClick={() => openComposer(group)}>
      <FaPlus aria-hidden="true" /> {label}
    </button>
  )

  return (
    <>
      <Reveal as="header" className="day-head">
        <div className="page-head">
          <p className="muted">{items ? `${items.length} ${items.length === 1 ? 'item' : 'itens'}` : ' '}</p>
          <h1>Rotina</h1>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => openComposer('suggested')}>
          <FaPlus aria-hidden="true" /> Novo
        </button>
      </Reveal>

      {!items &&
        (broken ? (
          <Reveal className="card empty">
            <p role="alert">Não foi possível carregar os itens.</p>
            <button type="button" className="btn btn-primary" onClick={() => void load()}>
              Tentar de novo
            </button>
          </Reveal>
        ) : (
          <p className="loading" role="status">
            Carregando…
          </p>
        ))}

      {items && (
        <>
          <Reveal as="section" className="card">
            <div className="card-head">
              <h2>Essenciais</h2>
              <span className="slot-rings" role="img" aria-label={`${essentials.length} de ${MAX_ESSENTIALS} essenciais`}>
                {Array.from({ length: MAX_ESSENTIALS }, (_, i) => (
                  <i key={i} data-on={i < essentials.length || undefined} />
                ))}
              </span>
            </div>
            {BLOCKS.map(({ value }) => (
              <Rows key={value} items={essentials.filter((i) => i.block === value)} onOpen={open} onReorder={(ids) => reorder(`essential:${value}`, ids)} />
            ))}
            {Array.from({ length: Math.max(0, MAX_ESSENTIALS - essentials.length) }, (_, i) => (
              <div key={i}>{add('essential', 'Essencial vago')}</div>
            ))}
          </Reveal>

          <Reveal as="section" className="card">
            <div className="card-head">
              <h2>Sugeridos</h2>
            </div>
            {BLOCKS.map(({ value, label, Icon }) => {
              const list = suggested.filter((i) => i.block === value)
              if (list.length === 0) return null
              return (
                <div key={value} className="block">
                  <h3 className="muted block-title">
                    <Icon aria-hidden="true" /> {label}
                  </h3>
                  <Rows items={list} onOpen={open} onReorder={(ids) => reorder(`suggested:${value}`, ids)} />
                </div>
              )
            })}
            {add('suggested', 'Adicionar sugerido')}
          </Reveal>

          <Reveal as="section" className="card">
            <div className="card-head">
              <h2>A reduzir</h2>
            </div>
            <Rows items={reduce} onOpen={open} onReorder={(ids) => reorder('reduce', ids)} />
            {add('reduce', 'Adicionar algo a reduzir')}
          </Reveal>
        </>
      )}

      {shown && detail && (
        <ItemDetail
          key={shown.id}
          item={shown}
          open={detail.open}
          onClose={() => setDetail((d) => d && { ...d, open: false })}
          onEdit={() => setEditor((e) => ({ visit: (e?.visit ?? 0) + 1, item: shown, open: true }))}
          onRemove={() => void remove(shown)}
        />
      )}
      {editor && (
        <ItemEditor
          key={`editor-${editor.visit}`}
          item={editor.item}
          held={essentials.filter((i) => i.id !== editor.item.id).length}
          open={editor.open}
          onClose={() => setEditor((e) => e && { ...e, open: false })}
          onSaved={() => void load()}
        />
      )}
      {composer && <Composer key={`composer-${composer.visit}`} open={composer.open} group={composer.group} onClose={() => setComposer((c) => c && { ...c, open: false })} onSaved={() => void load()} />}
    </>
  )
}
