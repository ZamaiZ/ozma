import { useId, useState } from 'react'
import { Overlay } from '../../../shared/overlay/Overlay'
import { PHONE } from '../../../shared/ui/useMedia'
import { checkOffMenu, type OffMenu } from '../domain/meals'
import type { Slot } from '../domain/menu'
import { SLOT_LABELS } from './labels'

/** Vazio é "sem valor". Aceita vírgula decimal e ponto de milhar. */
function parse(text: string): number | null {
  const value = text.trim()
  if (!value) return null
  const plain = /^\d{1,3}(\.\d{3})+(,\d+)?$/.test(value) ? value.replace(/\./g, '') : value
  return Number(plain.replace(',', '.'))
}

type Props = { open: boolean; slot: Slot; onSubmit: (input: OffMenu) => void; onClose: () => void }

export function OffMenuSheet({ open, slot, onSubmit, onClose }: Props) {
  const form = useId()
  const [name, setName] = useState('')
  const [kcal, setKcal] = useState('')
  const [protein, setProtein] = useState('')
  const input: OffMenu = { name, kcal: parse(kcal), protein: parse(protein) }
  const problem = checkOffMenu(input)

  return (
    <Overlay
      open={open}
      onClose={onClose}
      title="Comi fora"
      subtitle={SLOT_LABELS[slot]}
      variant="drawer"
      footer={
        <button type="submit" form={form} className="btn btn-primary btn-block" disabled={!!problem}>
          Anotar
        </button>
      }
    >
      <form
        id={form}
        className="form"
        onSubmit={(e) => {
          e.preventDefault()
          if (!problem) onSubmit(input)
        }}
      >
        <label className="field">
          <span>O que foi?</span>
          <input type="text" maxLength={60} value={name} data-autofocus={!window.matchMedia(PHONE).matches || undefined} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="field">
          <span>Energia em kcal (opcional)</span>
          <input type="text" inputMode="numeric" value={kcal} onChange={(e) => setKcal(e.target.value)} />
        </label>
        <label className="field">
          <span>Proteína em gramas (opcional)</span>
          <input type="text" inputMode="decimal" value={protein} onChange={(e) => setProtein(e.target.value)} />
        </label>
        <small className="muted" role="status">
          {name.trim() ? problem : null}
        </small>
      </form>
    </Overlay>
  )
}
