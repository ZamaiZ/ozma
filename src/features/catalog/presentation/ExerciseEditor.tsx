/** Criar e editar um exercício, com a figura acendendo, a mídia e o histórico. */
import { useEffect, useState } from 'react'
import { FaRotate } from 'react-icons/fa6'
import { levelsOfLinks } from '../../../shared/lib/body/pixels'
import type { View } from '../../../shared/lib/body/types'
import { bestView, turned } from '../../../shared/lib/body/views'
import type { MuscleLink } from '../../../shared/lib/muscles'
import { Confirm } from '../../../shared/overlay/Confirm'
import { Overlay } from '../../../shared/overlay/Overlay'
import { useToast } from '../../../shared/overlay/Toast'
import { BodyFigure } from '../../../shared/ui/body/BodyFigure'
import type { BodyLoader } from '../../../shared/ui/body/images'
import { Segmented } from '../../../shared/ui/Segmented'
import type { CatalogService } from '../application/catalogService'
import type { NewMedia } from '../application/ports'
import { checkExercise, cleanName, describeChange, NAME_MAX, type Exercise, type ExerciseDraft, type HistoryEntry } from '../domain/exercise'
import { MEASURES, messageOf } from './form'
import { MediaField } from './MediaField'
import { MusclePicker } from './MusclePicker'

type Props = {
  open?: boolean
  service: CatalogService
  exercise: Exercise | null
  others: Exercise[]
  onClose: () => void
  onSaved: () => void
  makeThumb?: (file: File) => Promise<Blob>
  load?: BodyLoader
}

const when = (at: string) => new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' }).format(new Date(at))

/** Para saber se algo mudou: a ordem dos músculos não conta. */
const signature = (d: ExerciseDraft) => JSON.stringify([d.name, d.measure, d.active, d.muscles.map((l) => `${l.muscle}:${l.role}`).sort(), d.media?.path ?? null])

const fresh = (): ExerciseDraft => ({ id: crypto.randomUUID(), name: '', measure: 'reps', active: true, muscles: [], media: null, revision: null })

export function ExerciseEditor({ open = true, service, exercise, others, onClose, onSaved, makeThumb, load }: Props) {
  // o que estava gravado quando o editor abriu: é contra isso que se compara
  const [start] = useState<ExerciseDraft>(() => {
    if (!exercise) return fresh()
    const { createdAt: _createdAt, ...rest } = exercise
    return rest
  })
  const [draft, setDraft] = useState(start)
  const [file, setFile] = useState<NewMedia | null>(null)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [preparing, setPreparing] = useState(false)
  const [progress, setProgress] = useState<number | null>(null)
  const [asking, setAsking] = useState<'discard' | 'delete' | null>(null)
  const [history, setHistory] = useState<HistoryEntry[] | 'loading' | 'error' | null>(null)
  const [url, setUrl] = useState<string>()
  const [side, setSide] = useState<View | null>(null)
  const toast = useToast()

  const change = (patch: Partial<ExerciseDraft>) => {
    setDraft((now) => ({ ...now, ...patch }))
    setError('')
  }
  const muscles = (value: MuscleLink[]) => {
    change({ muscles: value })
    setSide(null)
  }

  const path = draft.media?.path
  useEffect(() => {
    setUrl(undefined)
    if (!path) return
    let live = true
    service.urls([path]).then(
      (found) => live && setUrl(found[path]),
      () => {},
    )
    return () => void (live = false)
  }, [service, path])

  const main = draft.muscles.filter((l) => l.role === 'principal')
  const view = side ?? bestView((main.length ? main : draft.muscles).map((l) => l.muscle))
  const dirty = !!file || signature(draft) !== signature(start)

  function canClose() {
    if (saving) return false
    if (!dirty) return true
    setAsking('discard')
    return false
  }

  function undo(saved: ExerciseDraft) {
    service.save([{ draft: { ...saved, active: true, revision: (saved.revision ?? 0) + 1 } }]).then(
      () => onSaved(),
      (problem) => toast(messageOf(problem), 'error'),
    )
  }

  async function save() {
    if (saving || preparing) return
    const problem = checkExercise(draft, others)
    if (problem) return setError(problem)
    setSaving(true)
    setError('')
    try {
      const [saved] = await service.save([{ draft: { ...draft, name: cleanName(draft.name) }, media: file ?? undefined }], file ? setProgress : undefined)
      if (exercise?.active && !saved.active) toast('Exercício desativado.', undefined, { label: 'Desfazer', run: () => undo(saved) })
      else toast('Exercício salvo.')
      onSaved()
    } catch (problem) {
      setError(messageOf(problem))
    } finally {
      setSaving(false)
      setProgress(null)
    }
  }

  async function remove() {
    try {
      await service.remove(exercise!)
      setAsking(null)
      toast('Exercício excluído.')
      onSaved()
    } catch (problem) {
      setAsking(null)
      setError(messageOf(problem))
    }
  }

  function showHistory() {
    setHistory('loading')
    service.history(draft.id).then(setHistory, () => setHistory('error'))
  }

  return (
    <>
      <Overlay
        open={open}
        onClose={onClose}
        canClose={canClose}
        title={exercise ? 'Editar exercício' : 'Novo exercício'}
        footer={
          <>
            {exercise && (
              <>
                <button type="button" className="btn btn-ghost" disabled={saving} onClick={() => setAsking('delete')}>
                  Excluir
                </button>
                <span className="spacer" />
              </>
            )}
            <button type="button" className="btn btn-primary" disabled={saving || preparing} onClick={() => void save()}>
              {saving ? 'Salvando…' : 'Salvar'}
            </button>
          </>
        }
      >
        <div className="editor">
          <div className="editor-preview">
            <div className="editor-stage">
              <BodyFigure view={view} levels={levelsOfLinks(draft.muscles)} label="Músculos deste exercício" load={load} />
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSide(turned(view))}>
              <FaRotate aria-hidden="true" />
              Virar
            </button>
          </div>

          {/* durante o envio nada muda: o que fosse mexido agora se perderia */}
          <fieldset className="lock" disabled={saving}>
            <form
              className="editor-form"
              onSubmit={(e) => {
                e.preventDefault()
                void save()
              }}
            >
              {error && (
                <p className="alert" role="alert">
                  {error}
                </p>
              )}
              <label className="field">
                <span>Nome</span>
                <input value={draft.name} maxLength={NAME_MAX} autoComplete="off" onChange={(e) => change({ name: e.target.value })} />
              </label>
              <Segmented label="Medida" options={MEASURES} value={draft.measure} onChange={(measure) => change({ measure })} />
              <label className="editor-check">
                <input type="checkbox" checked={draft.active} onChange={(e) => change({ active: e.target.checked })} />
                <span>Ativo</span>
              </label>

              <fieldset>
                <legend>Músculos</legend>
                <p className="muted">Um toque marca como principal, dois como auxiliar.</p>
                <MusclePicker value={draft.muscles} onChange={muscles} />
              </fieldset>

              <MediaField
                current={draft.media}
                url={url}
                value={file}
                onChange={setFile}
                onRemove={() => change({ media: null })}
                progress={progress}
                onBusy={setPreparing}
                makeThumb={makeThumb}
              />

              {exercise && (
                <fieldset>
                  <legend className="sr-only">Histórico</legend>
                  <button type="button" className="link-btn" onClick={showHistory}>
                    Alterações
                  </button>
                  {history === 'loading' && <p className="muted">Carregando…</p>}
                  {history === 'error' && <p className="muted">Não foi possível carregar as alterações.</p>}
                  {Array.isArray(history) && (
                    <ul className="editor-history">
                      {history.map((entry, i) => (
                        <li key={i}>
                          <span>{describeChange(entry)}</span>
                          <span className="muted">{when(entry.at)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </fieldset>
              )}
            </form>
          </fieldset>
        </div>
      </Overlay>

      <Confirm
        open={asking === 'discard'}
        title="Descartar alterações?"
        message="O que você mudou neste exercício se perde."
        confirmLabel="Descartar"
        danger
        onConfirm={() => {
          setAsking(null)
          onClose()
        }}
        onClose={() => setAsking(null)}
      />
      <Confirm
        open={asking === 'delete'}
        title="Excluir exercício?"
        message={`"${start.name}" sai do catálogo. Isso não pode ser desfeito.`}
        confirmLabel="Excluir"
        danger
        onConfirm={remove}
        onClose={() => setAsking(null)}
      />
    </>
  )
}
