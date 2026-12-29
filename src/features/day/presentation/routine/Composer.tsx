import { m } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { FaClone, FaListUl, FaTrash } from 'react-icons/fa6'
import { useEntrance } from '../../../../shared/motion/Motion'
import { Confirm } from '../../../../shared/overlay/Confirm'
import { Overlay } from '../../../../shared/overlay/Overlay'
import { useToast } from '../../../../shared/overlay/Toast'
import type { EditItem } from '../../application/dayService'
import { MAX_ESSENTIALS } from '../../domain/essentials'
import { parseList } from '../../domain/paste'
import { useDay } from '../context'
import { iconOf, type Group } from '../groups'
import { failure } from '../useToday'
import { countEssentials, emptyDraft, fitEssentials, isBlank, MAX_DRAFTS, statusOf, toEntry, type Draft } from './drafts'
import { fly } from './fly'
import { Ideas } from './Ideas'
import { ItemSheet } from './ItemSheet'
import { Slide } from './Slide'
import { Tray } from './Tray'
import '../day.css'
import './routine.css'

type Props = {
  open: boolean
  /** Com o que o primeiro item nasce. */
  group?: Group
  onClose: () => void
  /** Algo foi gravado. */
  onSaved: () => void
}

/** A gaveta de criação: vários itens de uma vez, cada um com a sua ficha. Quem chama troca a `key` a cada abertura. */
export default function Composer({ open, group = 'suggested', onClose, onSaved }: Props) {
  const service = useDay()
  const toast = useToast()
  const [existing, setExisting] = useState<EditItem[]>([])
  const [drafts, setDrafts] = useState<Draft[]>(() => [emptyDraft(group)])
  const [activeKey, setActiveKey] = useState(() => drafts[0].key)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [asking, setAsking] = useState(false)
  const [pasting, setPasting] = useState<string | null>(null)
  const busy = useRef(false)
  const slideIn = useEntrance({ opacity: 0, x: 24 })

  useEffect(() => {
    let alive = true
    const load = () =>
      void service.list().then(
        (list) => {
          if (!alive) return
          setExisting(list)
          // durante a gravação os novos já contam como existentes: não mexer no que falta
          if (!busy.current) setDrafts((all) => fitEssentials(all, list.filter((i) => i.essential).length))
        },
        () => {}, // sem a lista, quem confere as vagas é o "Salvar"
      )
    load()
    const stop = service.watch(load)
    return () => {
      alive = false
      stop()
    }
  }, [service])

  const active = drafts.find((d) => d.key === activeKey) ?? drafts[0]
  const held = existing.filter((i) => i.essential).length
  const used = held + countEssentials(drafts)
  const ready = drafts.filter((d) => statusOf(d) === 'ready')
  const dirty = drafts.some((d) => !isBlank(d))

  /** Sem vaga de essencial, o item novo nasce sugerido. */
  const groupFor = (wanted: Group, taken = used): Group => (wanted === 'essential' && taken >= MAX_ESSENTIALS ? 'suggested' : wanted)

  const patch = (change: Partial<Draft>) => {
    setError(null)
    setDrafts((all) => all.map((d) => (d.key === active.key ? { ...d, ...change } : d)))
  }

  function insert(draft: Draft) {
    setDrafts((all) => [...all, draft])
    setActiveKey(draft.key)
  }

  const add = () => insert(emptyDraft(groupFor(active.group), active.block))

  function duplicate() {
    if (drafts.length >= MAX_DRAFTS) return
    const copy = emptyDraft(groupFor(active.group), active.block)
    insert({ ...active, key: copy.key, group: copy.group, title: active.title && `${active.title} (cópia)`.slice(0, 60) })
  }

  function remove() {
    const index = drafts.indexOf(active)
    const rest = drafts.filter((d) => d.key !== active.key)
    const next = rest.length ? rest : [emptyDraft(groupFor(active.group, used - (active.group === 'essential' ? 1 : 0)), active.block)]
    setDrafts(next)
    setActiveKey(next[Math.min(index, next.length - 1)].key)
  }

  function pickIdea(title: string, orb: Element) {
    let target = active.key
    if (isBlank(active)) patch({ title, group: active.group === 'reduce' ? groupFor('suggested') : active.group })
    else if (drafts.length >= MAX_DRAFTS) return setError(`Cabem ${MAX_DRAFTS} itens por vez.`)
    else {
      const draft = { ...emptyDraft(groupFor(active.group === 'reduce' ? 'suggested' : active.group), active.block), title }
      target = draft.key
      insert(draft)
    }
    fly(orb, () => document.querySelector(`.tray [data-key="${target}"] .tray-face`))
  }

  function importLines(text: string) {
    const lines = parseList(text)
    if (lines.length === 0) return
    // os em branco saem: a lista ocupa o lugar deles
    const base = drafts.filter((d) => !isBlank(d))
    const taken = held + countEssentials(base)
    let added = 0
    const made = lines.slice(0, MAX_DRAFTS - base.length).map((line) => {
      const wanted = groupFor(active.group, taken + added)
      if (wanted === 'essential') added++
      return { ...emptyDraft(wanted, line.block ?? active.block), title: line.title, time: line.time ?? '' }
    })
    if (made.length === 0) return setError(`Cabem ${MAX_DRAFTS} itens por vez.`)
    setDrafts([...base, ...made])
    setActiveKey(made[0].key)
    setPasting(null)
    setError(lines.length > made.length ? `Cabem ${MAX_DRAFTS} itens por vez. O resto ficou de fora.` : null)
  }

  async function save() {
    if (busy.current || ready.length === 0) return
    busy.current = true
    setSaving(true)
    setError(null)
    try {
      const result = await service.saveMany(ready.map(toEntry))
      const done = new Set(result.saved)
      const left = drafts.filter((d) => !done.has(d.key) && !isBlank(d))
      const count = done.size
      if (count) {
        toast(`${count === 1 ? 'Item anotado na rotina' : `${count} itens na rotina`}.${result.tomorrow ? ' Essenciais valem a partir de amanhã.' : ''}`)
        onSaved()
      }
      if (!result.error && left.length === 0) return onClose()
      const next = left.length ? left : [emptyDraft('suggested')]
      setDrafts(next)
      setActiveKey(next[0].key)
      if (result.error) setError(count ? 'Só parte foi salva. O que faltou continua aqui.' : failure(result.error))
    } catch (e) {
      setError(failure(e))
    } finally {
      busy.current = false
      setSaving(false)
    }
  }

  return (
    <>
      <Overlay
        open={open}
        onClose={onClose}
        canClose={() => {
          if (busy.current) return false
          if (!dirty) return true
          setAsking(true)
          return false
        }}
        title="Novo na rotina"
        variant="drawer"
        head={
          <Tray
            items={drafts.map((d, i) => ({
              key: d.key,
              // o nome real de algo a reduzir não vai para a bandeja
              label: (d.group === 'reduce' ? d.nickname : d.title).trim() || `Item ${i + 1}`,
              Icon: iconOf(d.group === 'reduce' ? 'reduce' : 'do', d.block),
              status: statusOf(d),
              essential: d.group === 'essential',
            }))}
            selected={active.key}
            onSelect={setActiveKey}
            onAdd={drafts.length < MAX_DRAFTS ? add : undefined}
          />
        }
        footer={
          <>
            <button type="button" className="icon-btn" aria-label="Duplicar" title="Duplicar" disabled={isBlank(active) || drafts.length >= MAX_DRAFTS} onClick={duplicate}>
              <FaClone aria-hidden="true" />
            </button>
            <button type="button" className="icon-btn is-danger" aria-label="Excluir este item" title="Excluir este item" disabled={saving || (drafts.length === 1 && isBlank(active))} onClick={remove}>
              <FaTrash aria-hidden="true" />
            </button>
            <button type="button" className="icon-btn" aria-label="Colar lista" title="Colar lista" aria-expanded={pasting !== null} onClick={() => setPasting((p) => (p === null ? '' : null))}>
              <FaListUl aria-hidden="true" />
            </button>
            <span className="spacer" />
            <span className="sheet-key" aria-hidden="true">
              Ctrl + Enter
            </span>
            <button type="button" className="btn btn-primary" disabled={saving || ready.length === 0} onClick={() => void save()}>
              {saving ? 'Salvando…' : ready.length > 1 ? `Salvar ${ready.length}` : 'Salvar'}
            </button>
          </>
        }
      >
        <div
          className="composer"
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || !(e.ctrlKey || e.metaKey)) return
            e.preventDefault()
            void save()
          }}
        >
          {error && (
            <p role="alert" className="alert">
              {error}
            </p>
          )}
          <Slide show={pasting !== null}>
            <label className="field">
              <span>Uma coisa por linha</span>
              <textarea rows={4} placeholder={'07:30 Treinar\nLer 10 páginas'} value={pasting ?? ''} onChange={(e) => setPasting(e.target.value)} />
            </label>
            <button type="button" className="btn btn-ghost btn-sm" disabled={!pasting?.trim()} onClick={() => importLines(pasting ?? '')}>
              Adicionar à bandeja
            </button>
          </Slide>
          <m.div key={active.key} initial={slideIn} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}>
            <ItemSheet value={active} used={used} onChange={patch} onLines={importLines} />
          </m.div>
          {active.group !== 'reduce' && <Ideas block={active.block} taken={[...drafts.map((d) => d.title), ...existing.map((i) => i.title)]} onPick={pickIdea} />}
        </div>
      </Overlay>

      <Confirm
        open={asking && open}
        title="Descartar o que você começou?"
        message="Nada disso foi salvo."
        confirmLabel="Descartar"
        danger
        onClose={() => setAsking(false)}
        onConfirm={() => {
          setAsking(false)
          onClose()
        }}
      />
    </>
  )
}
