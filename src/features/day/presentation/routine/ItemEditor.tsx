import { useRef, useState } from 'react'
import { Confirm } from '../../../../shared/overlay/Confirm'
import { Overlay } from '../../../../shared/overlay/Overlay'
import { useToast } from '../../../../shared/overlay/Toast'
import type { EditItem } from '../../application/dayService'
import { useDay } from '../context'
import { groupOf } from '../groups'
import { failure } from '../useToday'
import { statusOf, toItem, type Draft } from './drafts'
import { ItemSheet } from './ItemSheet'

const toDraft = (i: EditItem): Draft => ({ key: i.id, group: groupOf(i), title: i.title, nickname: i.nickname ?? '', block: i.block ?? 'morning', time: i.time ?? '' })

type Props = {
  item: EditItem
  /** Essenciais que já ocupam vaga, sem contar este. */
  held: number
  open: boolean
  onClose: () => void
  onSaved: () => void
}

/** Edição de um item. O estado nasce dele ao abrir: quem chama troca a `key` a cada abertura. */
export function ItemEditor({ item, held, open, onClose, onSaved }: Props) {
  const service = useDay()
  const toast = useToast()
  const [first] = useState(() => toDraft(item))
  const [draft, setDraft] = useState(first)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [asking, setAsking] = useState(false)
  const busy = useRef(false)

  const dirty = JSON.stringify(draft) !== JSON.stringify(first)
  const ready = statusOf(draft) === 'ready' && !saving

  async function save() {
    if (busy.current || statusOf(draft) !== 'ready') return
    busy.current = true
    setSaving(true)
    setError(null)
    try {
      const from = await service.saveItem(item.id, toItem(draft), draft.group === 'essential')
      toast(from === 'tomorrow' ? 'Vale a partir de amanhã.' : 'Item atualizado.')
      onSaved()
      onClose()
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
        title="Editar"
        variant="drawer"
        footer={
          <>
            <span className="spacer" />
            <span className="sheet-key" aria-hidden="true">
              Ctrl + Enter
            </span>
            <button type="button" className="btn btn-primary" disabled={!ready} onClick={() => void save()}>
              {saving ? 'Salvando…' : 'Salvar'}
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
          <ItemSheet value={draft} kind={item.kind} used={held + (draft.group === 'essential' ? 1 : 0)} onChange={(patch) => (setError(null), setDraft((d) => ({ ...d, ...patch })))} />
        </div>
      </Overlay>

      <Confirm
        open={asking && open}
        title="Descartar alterações?"
        message="O que você mudou neste item não foi salvo."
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
