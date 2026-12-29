import { useRef } from 'react'
import { Overlay } from '../../../shared/overlay/Overlay'
import { TRIGGERS, type Trigger } from '../domain/item'
import type { TodayView } from '../domain/today'

const TRIGGER_LABELS: Record<Trigger, string> = {
  message: 'Mensagem',
  meetup: 'Encontro',
  alone: 'Sozinho em casa',
  boredom: 'Tédio',
  anxiety: 'Ansiedade',
  tired: 'Cansaço',
  other: 'Outro',
}

/** O registro sendo escrito. `day` é o dia da tela em que a folha abriu. */
export type UseDraft = { day: string; yesterday: boolean; itemId: string | null; trigger: Trigger | null; note: string }

type Props = {
  draft: UseDraft | null
  /** Só apelidos. */
  items: TodayView['reduce']
  onChange: (draft: UseDraft) => void
  onSubmit: (draft: UseDraft) => void
  onCreate: () => void
  onClose: () => void
}

export function LogUseSheet({ draft, items, onChange, onSubmit, onCreate, onClose }: Props) {
  // enquanto a folha sai da tela, continua mostrando o que tinha
  const last = useRef(draft)
  if (draft) last.current = draft
  const shown = last.current
  const ready = !!draft?.itemId && !!draft.trigger && items.some((i) => i.id === draft.itemId)

  return (
    <Overlay
      open={!!draft}
      onClose={onClose}
      title="Registrar uso"
      subtitle={shown?.yesterday ? 'Ontem' : undefined}
      variant="drawer"
      footer={
        items.length > 0 && (
          <button type="button" className="btn btn-primary btn-block" disabled={!ready} onClick={() => ready && onSubmit(draft)}>
            Registrar
          </button>
        )
      }
    >
      {shown && items.length === 0 && (
        <div className="log">
          <p>Nada para reduzir ainda.</p>
          <button type="button" className="btn btn-primary" onClick={onCreate}>
            Cadastrar
          </button>
        </div>
      )}
      {shown && items.length > 0 && (
        <div className="log form">
          <div className="pills" role="group" aria-label="O que foi">
            {items.map((item) => (
              <button key={item.id} type="button" className="pill" aria-pressed={shown.itemId === item.id} onClick={() => onChange({ ...shown, itemId: item.id })}>
                {item.label}
              </button>
            ))}
          </div>
          <div className="block" role="group" aria-label="O que veio antes">
            <h3 className="muted">O que veio antes?</h3>
            <div className="pills">
              {TRIGGERS.map((trigger) => (
                <button key={trigger} type="button" className="pill" aria-pressed={shown.trigger === trigger} onClick={() => onChange({ ...shown, trigger })}>
                  {TRIGGER_LABELS[trigger]}
                </button>
              ))}
            </div>
          </div>
          <label className="field">
            <span>Nota (opcional)</span>
            <textarea rows={3} maxLength={500} value={shown.note} onChange={(e) => onChange({ ...shown, note: e.target.value })} />
          </label>
        </div>
      )}
    </Overlay>
  )
}
