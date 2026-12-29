import { useState } from 'react'
import { FaCheck, FaPlus } from 'react-icons/fa6'
import { Reveal } from '../../../shared/motion/Reveal'
import { useToast } from '../../../shared/overlay/Toast'
import { RingsMark } from '../../../shared/ui/RingsMark'
import { MAX_ESSENTIALS } from '../domain/essentials'
import type { Block, ItemDraft } from '../domain/item'
import { useDay } from './context'
import { ItemForm } from './ItemForm'
import { failure } from './useToday'

const idea = (title: string, block: Block): ItemDraft => ({ kind: 'do', title, nickname: null, block, time: null })

const IDEAS = [
  idea('Acordar no horário', 'morning'),
  idea('Treinar', 'morning'),
  idea('Caminhar', 'afternoon'),
  idea('Ler 10 páginas', 'night'),
  idea('Dormir no horário', 'night'),
]

const LIMIT = `São no máximo ${MAX_ESSENTIALS} essenciais.`

/** Antes do primeiro item: escolher até 3 essenciais. Nada é gravado antes de "Começar". */
export function FirstAccess({ onBusy, onStarted }: { onBusy: (busy: boolean) => void; onStarted: () => Promise<void> }) {
  const service = useDay()
  const toast = useToast()
  const [options, setOptions] = useState(IDEAS)
  const [picked, setPicked] = useState<ReadonlySet<number>>(new Set())
  const [creating, setCreating] = useState(false)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  function toggle(index: number) {
    const next = new Set(picked)
    if (!next.delete(index)) {
      if (next.size >= MAX_ESSENTIALS) return setMessage(LIMIT)
      next.add(index)
    }
    setMessage('')
    setPicked(next)
  }

  function add(draft: ItemDraft) {
    setOptions([...options, draft])
    setCreating(false)
    if (picked.size >= MAX_ESSENTIALS) return setMessage(LIMIT)
    setMessage('')
    setPicked(new Set(picked).add(options.length))
  }

  async function begin() {
    if (busy) return
    setBusy(true)
    onBusy(true)
    try {
      await service.start(options.filter((_, i) => picked.has(i)))
    } catch (error) {
      // aviso flutuante: se parte foi salva, este cartão sai da tela
      toast(failure(error), 'error')
    }
    // o botão só volta com a tela atualizada, senão um segundo toque criaria tudo de novo
    await onStarted()
    setBusy(false)
    onBusy(false)
  }

  return (
    <Reveal as="section" className="card first">
      <RingsMark size={72} />
      <h2>Comece com até 3 essenciais</h2>
      <p className="muted">São o mínimo de um bom dia. Dá para trocar depois.</p>
      <div className="pills">
        {options.map((option, i) => (
          <button key={i} type="button" className="pill" aria-pressed={picked.has(i)} onClick={() => toggle(i)}>
            {picked.has(i) && <FaCheck aria-hidden="true" />}
            <span>{option.title}</span>
          </button>
        ))}
      </div>
      {message && (
        <p className="alert" role="alert">
          {message}
        </p>
      )}
      {creating ? (
        <ItemForm kind="do" submitLabel="Adicionar" onSubmit={add} onCancel={() => setCreating(false)} />
      ) : (
        <button type="button" className="link-btn" onClick={() => setCreating(true)}>
          <FaPlus aria-hidden="true" /> Criar o meu
        </button>
      )}
      <button type="button" className="btn btn-primary btn-block" disabled={picked.size === 0 || busy} onClick={() => void begin()}>
        Começar
      </button>
    </Reveal>
  )
}
