import { lazy, Suspense, useState } from 'react'
import { Reveal } from '../../../shared/motion/Reveal'
import type { Which } from '../application/dayService'
import { bottleFills, dayGoal, formatLiters, formatVolume, waterTotal, type WaterDay } from '../domain/water'
import { Bottle } from './Bottle'
import type { Water } from './useWater'
import './body.css'

const WaterSheet = lazy(() => import('./WaterSheet'))

export function WaterCard({ water, which }: { water: Water; which: Which }) {
  /** A folha de ajuste. `visit` troca a cada abertura, para ela nascer com o valor atual. */
  const [sheet, setSheet] = useState<{ visit: number; open: boolean } | null>(null)
  const { state } = water
  const view = state.status === 'ready' ? state.view : null

  return (
    <Reveal as="section" className="card water">
      <div className="card-head">
        <h2>Água</h2>
        {view && (
          <span className="water-total">
            {formatLiters(waterTotal(view.logs))} de {formatLiters(dayGoal(view, which === 'today'))} L
          </span>
        )}
      </div>

      {state.status === 'loading' && (
        <p className="muted" role="status">
          Carregando…
        </p>
      )}
      {state.status === 'error' && (
        <>
          <p role="alert">Não foi possível carregar a água.</p>
          <button type="button" className="btn btn-ghost btn-sm" onClick={water.retry}>
            Tentar de novo
          </button>
        </>
      )}

      {view && <Bottles water={water} view={view} goal={dayGoal(view, which === 'today')} onAdjust={() => setSheet((s) => ({ visit: (s?.visit ?? 0) + 1, open: true }))} />}

      {view && sheet && (
        <Suspense fallback={null}>
          <WaterSheet key={sheet.visit} open={sheet.open} settings={view.settings} onSave={water.save} onClose={() => setSheet((s) => s && { ...s, open: false })} />
        </Suspense>
      )}
    </Reveal>
  )
}

function Bottles({ water, view, goal, onAdjust }: { water: Water; view: WaterDay; goal: number; onAdjust: () => void }) {
  const { bottleMl, sipMl } = view.settings
  const total = waterTotal(view.logs)
  return (
    <>
      <div className="bottles" role="group" aria-label="Garrafas">
        {bottleFills(total, goal, bottleMl).map((fill, i) => (
          <button key={i} type="button" className="bottle" disabled={fill >= 1} aria-label={`Garrafa ${i + 1}: ${fill >= 1 ? 'cheia' : `somar ${formatVolume(bottleMl)}`}`} onClick={() => water.add(bottleMl)}>
            <Bottle fill={fill} />
          </button>
        ))}
      </div>
      {total > goal && <p className="muted water-over">+{formatLiters(total - goal)} L além</p>}
      <div className="water-actions">
        <button type="button" className="pill" onClick={() => water.add(bottleMl)}>
          +{formatVolume(bottleMl)}
        </button>
        <button type="button" className="pill" aria-label={`Gole, ${formatVolume(sipMl)}`} onClick={() => water.add(sipMl)}>
          Gole
        </button>
        {view.logs.length > 0 && (
          <button type="button" className="link-btn" aria-label="Desfazer o último" onClick={water.undo}>
            Desfazer
          </button>
        )}
        <button type="button" className="link-btn water-adjust" aria-haspopup="dialog" onClick={onAdjust}>
          Ajustar
        </button>
      </div>
    </>
  )
}
