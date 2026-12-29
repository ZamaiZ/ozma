import { useState } from 'react'
import { Reveal } from '../motion/Reveal'
import { Overlay } from './Overlay'

type Props = {
  open: boolean
  title: string
  message: string
  confirmLabel: string
  danger?: boolean
  onConfirm: () => void | Promise<void>
  onClose: () => void
}

export function Confirm({ open, title, message, confirmLabel, danger, onConfirm, onClose }: Props) {
  const [busy, setBusy] = useState(false)
  async function confirm() {
    if (busy) return
    setBusy(true)
    try {
      await onConfirm()
    } finally {
      setBusy(false)
    }
  }
  return (
    <Overlay
      open={open}
      onClose={onClose}
      title={title}
      variant="confirm"
      footer={
        <>
          {/* no que apaga, o foco começa no Cancelar: um Enter a mais não pode custar os dados */}
          <button type="button" className="btn btn-ghost" data-autofocus={danger || undefined} onClick={onClose}>
            Cancelar
          </button>
          <button type="button" className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} data-autofocus={!danger || undefined} disabled={busy} onClick={() => void confirm()}>
            {confirmLabel}
          </button>
        </>
      }
    >
      <Reveal as="p">{message}</Reveal>
    </Overlay>
  )
}
