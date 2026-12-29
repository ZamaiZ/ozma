import { useState, type FormEvent } from 'react'
import { Overlay } from '../../../shared/overlay/Overlay'

/** O que a folha edita: os horários de uma noite (`closing`: a que está em aberto) ou os horários alvo. */
export type SleepDraft = { mode: 'night'; date: string; slept: string; woke: string; closing: boolean } | { mode: 'targets'; sleep: string; wake: string }

type Props = { open: boolean; draft: SleepDraft; onSave: (draft: SleepDraft) => Promise<boolean>; onClose: () => void }

function Time({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="field">
      <span>{label}</span>
      <input type="time" value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  )
}

export default function SleepSheet({ open, draft, onSave, onClose }: Props) {
  const [value, setValue] = useState(draft)
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    const saved = await onSave(value)
    setBusy(false)
    if (saved) onClose()
  }

  return (
    <Overlay
      open={open}
      onClose={onClose}
      title={draft.mode === 'night' ? 'Noite de sono' : 'Horários de sono'}
      variant="drawer"
      footer={
        <button type="submit" form="sleep-form" className="btn btn-primary btn-block" disabled={busy}>
          Salvar
        </button>
      }
    >
      <form id="sleep-form" className="form" onSubmit={(e) => void submit(e)}>
        {value.mode === 'night' ? (
          <>
            <Time label="Dormiu" value={value.slept} onChange={(slept) => setValue({ ...value, slept })} />
            <Time label="Acordou" value={value.woke} onChange={(woke) => setValue({ ...value, woke })} />
          </>
        ) : (
          <>
            <Time label="Dormir às" value={value.sleep} onChange={(sleep) => setValue({ ...value, sleep })} />
            <Time label="Acordar às" value={value.wake} onChange={(wake) => setValue({ ...value, wake })} />
          </>
        )}
      </form>
    </Overlay>
  )
}
