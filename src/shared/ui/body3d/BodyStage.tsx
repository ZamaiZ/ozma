/** A figura da tela: em 3D quando dá, em imagem enquanto ele não chega ou quando falha. */
import { useEffect, useState, type ComponentProps } from 'react'
import { BodyFigure } from '../body/BodyFigure'
import type { BodyLoader } from '../body/images'
import type { Model } from '../../lib/body3d/types'
import { Body3D } from './Body3D'
import { engine as real, type Engine } from './engine'
import './body3d.css'

/** O aviso só aparece se o modelo demorar mais que isto. */
const SLOW_MS = 400

type Props = Omit<ComponentProps<typeof Body3D>, 'model' | 'onLost' | 'create'> & { load?: BodyLoader; engine?: Engine }

export function BodyStage({ load, engine = real, ...figure }: Props) {
  const [supported] = useState(() => engine.supported())
  const [model, setModel] = useState<Model | null>(() => (supported ? engine.peek() : null))
  const [failed, setFailed] = useState(false)
  const [slow, setSlow] = useState(false)
  const ready = model !== null && !failed

  useEffect(() => {
    if (!supported || model || failed) return
    let alive = true
    const timer = window.setTimeout(() => setSlow(true), SLOW_MS)
    engine.load().then(
      (loaded) => alive && setModel(loaded),
      () => alive && setFailed(true),
    )
    return () => {
      alive = false
      window.clearTimeout(timer)
    }
  }, [engine, supported, model, failed])

  function lost() {
    setFailed(true)
    // a imagem só tem frente e costas
    figure.onFacing(figure.view.startsWith('back') ? 'back' : 'front')
  }

  function retry() {
    setSlow(false)
    setFailed(false)
  }

  return (
    <div className="body-stage" data-figure={ready ? '3d' : '2d'}>
      {ready ? (
        <Body3D {...figure} model={model} onLost={lost} create={engine.create} />
      ) : (
        <BodyFigure
          view={figure.view}
          finish={figure.finish}
          levels={figure.levels}
          highlight={figure.highlight}
          frame={figure.frame}
          visibleRatio={figure.visibleRatio}
          label={figure.label}
          onPick={figure.onPick}
          load={load}
        />
      )}
      {supported && !model && !failed && slow && (
        <p className="body-stage__note" role="status">
          Preparando o 3D…
        </p>
      )}
      {failed && (
        <div className="body-stage__note" role="alert">
          <p>Não foi possível abrir o 3D.</p>
          <button type="button" className="btn btn-ghost btn-sm" onClick={retry}>
            Tentar de novo
          </button>
        </div>
      )}
    </div>
  )
}
