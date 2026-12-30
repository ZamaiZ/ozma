/** A figura do corpo numa vista: pinta, aproxima nos músculos e diz qual foi tocado. */
import { useLayoutEffect, useRef, useState, type MouseEvent, type RefObject } from 'react'
import { muscleAt } from '../../lib/body/pixels'
import type { Finish, Level, View } from '../../lib/body/types'
import { BODY_INDEX, frameOf } from '../../lib/body/views'
import type { MuscleId } from '../../lib/muscles'
import { useTheme } from '../../theme/theme'
import { loadBody, useBodyImage, usePaint, type BodyLoader } from './images'
import './body.css'

/** Folga do toque, em pontos da tela. */
const TOUCH = 14

type Props = {
  view: View
  finish?: Finish
  levels?: Partial<Record<MuscleId, Level>>
  highlight?: readonly MuscleId[]
  /** Músculos em que a figura se aproxima. */
  frame?: readonly MuscleId[]
  /** Quanto da altura continua à vista quando um painel cobre a parte de baixo. */
  visibleRatio?: number
  label: string
  onPick?: (muscle: MuscleId | null) => void
  load?: BodyLoader
}

function useSize(ref: RefObject<HTMLElement | null>) {
  const [size, setSize] = useState({ width: 0, height: 0 })
  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    const read = () =>
      setSize((now) => (now.width === element.clientWidth && now.height === element.clientHeight ? now : { width: element.clientWidth, height: element.clientHeight }))
    read()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(read)
    observer.observe(element)
    return () => observer.disconnect()
  }, [ref])
  return size
}

export function BodyFigure({ view, finish, levels, highlight, frame = [], visibleRatio = 1, label, onPick, load = loadBody }: Props) {
  const theme = useTheme()
  const stage = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const size = useSize(stage)
  const { loaded, failed, retry } = useBodyImage(view, 'full', load)
  usePaint(canvas, loaded?.image, { theme, finish, levels, highlight })

  // a aproximação segue a vista que está desenhada, não a que ainda está chegando
  const zoom = loaded ? frameOf(loaded.view, frame, size, size.height * visibleRatio) : { scale: 1, x: 0, y: 0 }

  function pick(event: MouseEvent<HTMLCanvasElement>) {
    if (!loaded || !onPick) return
    const box = event.currentTarget.getBoundingClientRect()
    if (!box.width || !box.height) return
    const { image } = loaded
    const ratio = image.width / box.width
    onPick(muscleAt(image, (event.clientX - box.left) * ratio, ((event.clientY - box.top) * image.height) / box.height, TOUCH * ratio))
  }

  return (
    <div className="body-figure" ref={stage} aria-busy={!loaded && !failed}>
      <div className="body-figure__frame" hidden={failed} style={{ transform: `translate(${zoom.x}px, ${zoom.y}px) scale(${zoom.scale})` }}>
        <canvas
          ref={canvas}
          role="img"
          aria-label={label}
          className={onPick ? 'is-pickable' : undefined}
          width={loaded?.image.width ?? BODY_INDEX.width}
          height={loaded?.image.height ?? BODY_INDEX.height}
          onClick={pick}
        />
      </div>
      {!loaded && !failed && (
        <p className="body-figure__wait" role="status">
          Carregando…
        </p>
      )}
      {failed && (
        <div className="body-figure__error" role="alert">
          <p>Não foi possível carregar a figura.</p>
          <button type="button" className="btn btn-ghost btn-sm" onClick={retry}>
            Tentar de novo
          </button>
        </div>
      )}
    </div>
  )
}
