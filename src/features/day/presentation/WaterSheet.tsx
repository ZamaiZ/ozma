import { useState, type FormEvent } from 'react'
import { Overlay } from '../../../shared/overlay/Overlay'
import { formatLiters, type WaterSettings } from '../domain/water'

type Props = { open: boolean; settings: WaterSettings; onSave: (settings: WaterSettings) => Promise<boolean>; onClose: () => void }

export default function WaterSheet({ open, settings, onSave, onClose }: Props) {
  const [goal, setGoal] = useState(() => formatLiters(settings.goalMl))
  const [bottle, setBottle] = useState(() => String(settings.bottleMl))
  const [sip, setSip] = useState(() => String(settings.sipMl))
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    const saved = await onSave({ goalMl: Math.round(Number(goal.replace(',', '.')) * 1000), bottleMl: Number(bottle), sipMl: Number(sip) })
    setBusy(false)
    if (saved) onClose()
  }

  return (
    <Overlay
      open={open}
      onClose={onClose}
      title="Ajustar água"
      variant="drawer"
      footer={
        <button type="submit" form="water-form" className="btn btn-primary btn-block" disabled={busy}>
          Salvar
        </button>
      }
    >
      <form id="water-form" className="form" onSubmit={(e) => void submit(e)}>
        <label className="field">
          <span>Meta (litros)</span>
          <input inputMode="decimal" value={goal} onChange={(e) => setGoal(e.target.value)} />
        </label>
        <label className="field">
          <span>Garrafa (ml)</span>
          <input inputMode="numeric" value={bottle} onChange={(e) => setBottle(e.target.value)} />
        </label>
        <label className="field">
          <span>Gole (ml)</span>
          <input inputMode="numeric" value={sip} onChange={(e) => setSip(e.target.value)} />
        </label>
      </form>
    </Overlay>
  )
}
