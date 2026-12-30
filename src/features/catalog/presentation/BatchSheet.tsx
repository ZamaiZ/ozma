/** Cadastro em lote: cola os nomes, completa cada linha e salva tudo de uma vez. */
import { useState } from 'react'
import { FaTrash } from 'react-icons/fa6'
import { muscle as infoOf, type MuscleLink } from '../../../shared/lib/muscles'
import { Confirm } from '../../../shared/overlay/Confirm'
import { Overlay } from '../../../shared/overlay/Overlay'
import { useToast } from '../../../shared/overlay/Toast'
import { Segmented } from '../../../shared/ui/Segmented'
import type { CatalogService } from '../application/catalogService'
import type { NewMedia } from '../application/ports'
import { BATCH_MAX, checkExercise, NAME_MAX, nameKey, parseNames, TOO_MANY, type Exercise, type ExerciseDraft } from '../domain/exercise'
import { MEASURES, messageOf } from './form'
import { MediaField } from './MediaField'
import { MusclePicker } from './MusclePicker'

type Props = {
  open?: boolean
  service: CatalogService
  others: Exercise[]
  onClose: () => void
  onSaved: () => void
  makeThumb?: (file: File) => Promise<Blob>
}

type Row = { draft: ExerciseDraft; media: NewMedia | null; picking: boolean }

const newRow = (name: string): Row => ({
  draft: { id: crypto.randomUUID(), name: name.slice(0, NAME_MAX), measure: 'reps', active: true, muscles: [], media: null, revision: null },
  media: null,
  picking: false,
})

const summary = (links: MuscleLink[]) => links.map((l) => infoOf(l.muscle).name + (l.role === 'auxiliar' ? ' (aux.)' : '')).join(', ')

export function BatchSheet({ open = true, service, others, onClose, onSaved, makeThumb }: Props) {
  const [text, setText] = useState('')
  const [rows, setRows] = useState<Row[]>([])
  const [step, setStep] = useState<'text' | 'rows'>('text')
  /** Linhas que ainda estão fazendo a miniatura. */
  const [preparing, setPreparing] = useState<ReadonlySet<string>>(new Set())
  const [error, setError] = useState('')
  /** As linhas só reclamam depois da primeira tentativa de salvar. */
  const [tried, setTried] = useState(false)
  const [saving, setSaving] = useState(false)
  const [progress, setProgress] = useState<number | null>(null)
  const [asking, setAsking] = useState(false)
  const toast = useToast()

  const busy = preparing.size > 0
  const problemOf = (i: number) => checkExercise(rows[i].draft, [...others, ...rows.slice(0, i).map((r) => r.draft)])

  // pelo identificador, nunca pela posição: a miniatura pode chegar depois de as linhas mudarem
  const change = (id: string, make: (row: Row) => Row) => {
    setRows((now) => now.map((r) => (r.draft.id === id ? make(r) : r)))
    setError('')
  }
  const patch = (id: string, row: Partial<Row>) => change(id, (r) => ({ ...r, ...row }))
  const edit = (id: string, draft: Partial<ExerciseDraft>) => change(id, (r) => ({ ...r, draft: { ...r.draft, ...draft } }))
  const drop = (id: string) => {
    setRows((now) => now.filter((r) => r.draft.id !== id))
    if (rows.length === 1) setStep('text')
    setError('')
  }
  const markPreparing = (id: string, on: boolean) =>
    setPreparing((now) => {
      const next = new Set(now)
      if (on) next.add(id)
      else next.delete(id)
      return next
    })

  /** Volta para a lista de nomes sem perder o que cada linha já tem. */
  function back() {
    setText(rows.map((r) => r.draft.name).join('\n'))
    setStep('text')
    setError('')
  }

  function advance() {
    const names = parseNames(text)
    if (!names.length) return setError('Escreva ao menos um nome.')
    if (names.length > BATCH_MAX) return setError(TOO_MANY)
    const kept = new Map(rows.map((r) => [nameKey(r.draft.name), r]))
    setRows(
      names.map((name) => {
        const old = kept.get(nameKey(name))
        return old ? { ...old, draft: { ...old.draft, name } } : newRow(name)
      }),
    )
    setStep('rows')
    setTried(false)
    setError('')
  }

  function canClose() {
    if (saving) return false
    if (!rows.length && !text.trim()) return true
    setAsking(true)
    return false
  }

  async function save() {
    if (saving || busy) return
    if (rows.some((_, i) => problemOf(i))) {
      setTried(true)
      return setError('Complete as linhas marcadas.')
    }
    setSaving(true)
    setError('')
    try {
      await service.save(
        rows.map((r) => ({ draft: r.draft, media: r.media ?? undefined })),
        rows.some((r) => r.media) ? setProgress : undefined,
      )
      toast(rows.length === 1 ? '1 exercício salvo.' : `${rows.length} exercícios salvos.`)
      onSaved()
    } catch (problem) {
      setError(messageOf(problem))
    } finally {
      setSaving(false)
      setProgress(null)
    }
  }

  return (
    <>
      <Overlay
        open={open}
        onClose={onClose}
        canClose={canClose}
        title="Cadastrar em lote"
        footer={
          step === 'rows' ? (
            <>
              <button type="button" className="btn btn-ghost" disabled={saving || busy} onClick={back}>
                Voltar
              </button>
              <span className="spacer" />
              <button type="button" className="btn btn-primary" disabled={saving || busy} onClick={() => void save()}>
                {saving ? 'Salvando…' : 'Salvar tudo'}
              </button>
            </>
          ) : (
            <button type="button" className="btn btn-primary" onClick={advance}>
              Continuar
            </button>
          )
        }
      >
        <div className="batch">
          {error && (
            <p className="alert" role="alert">
              {error}
            </p>
          )}
          {progress !== null && <progress className="media-progress" value={progress} max={1} aria-label="Envio" />}

          {step === 'text' && (
            <label className="field">
              <span>Um nome por linha</span>
              <textarea value={text} onChange={(e) => (setText(e.target.value), setError(''))} />
            </label>
          )}

          {step === 'rows' && (
            <fieldset className="lock" disabled={saving}>
              <ul className="batch-rows">
                {rows.map(({ draft, media, picking }, i) => {
                  const problem = tried ? problemOf(i) : null
                  return (
                    <li key={draft.id} className="batch-row">
                      <div className="batch-line">
                        <label className="field">
                          <span>Nome</span>
                          <input value={draft.name} maxLength={NAME_MAX} autoComplete="off" onChange={(e) => edit(draft.id, { name: e.target.value })} />
                        </label>
                        <button type="button" className="icon-btn" aria-label={`Remover ${draft.name}`} onClick={() => drop(draft.id)}>
                          <FaTrash aria-hidden="true" />
                        </button>
                      </div>
                      <Segmented label="Medida" options={MEASURES} value={draft.measure} onChange={(measure) => edit(draft.id, { measure })} />
                      <div className="batch-muscles">
                        <button type="button" className="btn btn-ghost btn-sm" aria-expanded={picking} onClick={() => patch(draft.id, { picking: !picking })}>
                          Músculos
                        </button>
                        <span className="muted">{summary(draft.muscles) || 'Nenhum escolhido'}</span>
                      </div>
                      {picking && <MusclePicker value={draft.muscles} onChange={(muscles) => edit(draft.id, { muscles })} />}
                      <MediaField current={null} value={media} onChange={(value) => patch(draft.id, { media: value })} onRemove={() => {}} progress={null} onBusy={(on) => markPreparing(draft.id, on)} makeThumb={makeThumb} />
                      {problem && (
                        <p className="alert" role="alert">
                          {problem}
                        </p>
                      )}
                    </li>
                  )
                })}
              </ul>
            </fieldset>
          )}
        </div>
      </Overlay>

      <Confirm
        open={asking}
        title="Descartar alterações?"
        message="A lista que você montou se perde."
        confirmLabel="Descartar"
        danger
        onConfirm={() => {
          setAsking(false)
          onClose()
        }}
        onClose={() => setAsking(false)}
      />
    </>
  )
}
