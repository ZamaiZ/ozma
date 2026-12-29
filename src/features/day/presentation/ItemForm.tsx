import { useState, type FormEvent } from 'react'
import { checkItem, type Block, type ItemDraft, type Kind } from '../domain/item'
import { BLOCKS } from './blocks'
import { failure } from './useToday'

type Props = {
  kind: Kind
  initial?: ItemDraft
  /** Sem isto, o formulário não mostra a caixa "Essencial". */
  essential?: boolean
  submitLabel: string
  onSubmit: (draft: ItemDraft, essential: boolean) => void | Promise<void>
  onCancel: () => void
}

export function ItemForm({ kind, initial, essential, submitLabel, onSubmit, onCancel }: Props) {
  const [title, setTitle] = useState(initial?.title ?? '')
  const [nickname, setNickname] = useState(initial?.nickname ?? '')
  const [block, setBlock] = useState<Block>(initial?.block ?? 'morning')
  const [time, setTime] = useState(initial?.time ?? '')
  const [marked, setMarked] = useState(essential ?? false)
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    const draft: ItemDraft = kind === 'do' ? { kind, title, nickname: null, block, time: time || null } : { kind, title, nickname, block: null, time: null }
    const missing = checkItem(draft)
    setProblem(missing ?? '')
    if (missing || busy) return
    setBusy(true)
    try {
      await onSubmit(draft, marked)
    } catch (error) {
      setProblem(failure(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="form item-form" onSubmit={submit} noValidate>
      <label className="field">
        <span>Nome</span>
        <input value={title} maxLength={60} autoFocus onChange={(e) => setTitle(e.target.value)} />
      </label>
      {kind === 'reduce' && (
        <label className="field">
          <span>Apelido</span>
          <input value={nickname} maxLength={24} onChange={(e) => setNickname(e.target.value)} />
          <small>É o que aparece nas telas.</small>
        </label>
      )}
      {kind === 'do' && (
        <>
          <div className="pills" role="group" aria-label="Período">
            {BLOCKS.map(({ value, label }) => (
              <button key={value} type="button" className="pill" aria-pressed={block === value} onClick={() => setBlock(value)}>
                {label}
              </button>
            ))}
          </div>
          <label className="field">
            <span>Horário (opcional)</span>
            <input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
          </label>
        </>
      )}
      {essential !== undefined && (
        <label className="check-field">
          <input type="checkbox" checked={marked} onChange={(e) => setMarked(e.target.checked)} />
          Essencial
        </label>
      )}
      {problem && (
        <p className="alert" role="alert">
          {problem}
        </p>
      )}
      <div className="form-actions">
        <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel}>
          Cancelar
        </button>
        <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
          {submitLabel}
        </button>
      </div>
    </form>
  )
}
