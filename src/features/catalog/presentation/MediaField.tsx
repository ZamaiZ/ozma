/** Imagem, GIF ou vídeo do exercício: confere o arquivo, faz a miniatura e mostra a prévia. */
import { useEffect, useRef, useState } from 'react'
import { checkMedia, type Media } from '../domain/exercise'
import type { NewMedia } from '../application/ports'
import { makeThumbnail } from './thumbnail'

type Props = {
  /** A mídia já gravada e o endereço dela. */
  current: Media | null
  url?: string
  value: NewMedia | null
  onChange: (value: NewMedia | null) => void
  onRemove: () => void
  progress: number | null
  /** Avisa enquanto a miniatura está sendo feita: salvar nesse meio deixaria o arquivo para trás. */
  onBusy?: (busy: boolean) => void
  makeThumb?: (file: File) => Promise<Blob>
}

export function MediaField({ current, url, value, onChange, onRemove, progress, onBusy, makeThumb = makeThumbnail }: Props) {
  const [problem, setProblem] = useState('')
  const [local, setLocal] = useState('')
  const [busy, setBusy] = useState(false)
  /** Só a escolha mais nova vale. */
  const turn = useRef(0)
  const working = useRef(false)
  const report = useRef(onBusy)
  report.current = onBusy

  const mark = (value: boolean) => {
    working.current = value
    setBusy(value)
    report.current?.(value)
  }

  // o campo saiu da tela no meio do preparo: ninguém pode ficar esperando por ele
  useEffect(
    () => () => {
      turn.current++
      if (working.current) report.current?.(false)
    },
    [],
  )

  useEffect(() => {
    if (!value || typeof URL.createObjectURL !== 'function') return setLocal('')
    const made = URL.createObjectURL(value.file)
    setLocal(made)
    return () => URL.revokeObjectURL(made)
  }, [value])

  async function choose(file: File) {
    setProblem('')
    const check = checkMedia(file)
    if ('problem' in check) return setProblem(check.problem)
    const mine = ++turn.current
    mark(true)
    try {
      const thumb = await makeThumb(file)
      if (mine === turn.current) onChange({ file, thumb, kind: check.kind, mime: file.type })
    } catch {
      if (mine === turn.current) setProblem('Não foi possível ler esse arquivo.')
    } finally {
      if (mine === turn.current) mark(false)
    }
  }

  const kind = value?.kind ?? current?.kind
  const source = value ? local : url

  return (
    <fieldset>
      <legend>Imagem ou vídeo</legend>
      {kind &&
        (kind === 'video' ? (
          <video className="media-preview" src={source || undefined} muted controls playsInline preload="metadata" />
        ) : (
          <img className="media-preview" src={source || undefined} alt="Prévia da mídia" />
        ))}
      <div className="media-actions">
        {/* o campo do navegador fica escondido dentro do botão, que continua alcançável pelo teclado */}
        <label className="btn btn-ghost btn-sm media-pick">
          {kind ? 'Trocar arquivo' : 'Escolher arquivo'}
          <input
            type="file"
            className="sr-only"
            accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm"
            onChange={(e) => {
              const file = e.target.files?.[0]
              // o mesmo arquivo pode ser escolhido de novo depois de um erro
              e.target.value = ''
              if (file) void choose(file)
            }}
          />
        </label>
        {kind && (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => {
              turn.current++
              if (working.current) mark(false)
              onChange(null)
              onRemove()
            }}
          >
            Remover mídia
          </button>
        )}
      </div>
      <p className="muted media-hint">Imagem ou GIF até 10 MB, vídeo até 50 MB.</p>
      {busy && (
        <p className="muted media-hint" role="status">
          Preparando o arquivo…
        </p>
      )}
      {progress !== null && <progress className="media-progress" value={progress} max={1} aria-label="Envio" />}
      {problem && (
        <p className="alert" role="alert">
          {problem}
        </p>
      )}
    </fieldset>
  )
}
