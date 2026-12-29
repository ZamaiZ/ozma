import { useToast } from '../../../shared/overlay/Toast'
import { formatVolume } from '../domain/water'
import type { Water } from './useWater'

/** A água no topo da folha do "+": um toque lança em hoje e fecha. */
export function QuickWater({ water, onDone }: { water: Water; onDone: () => void }) {
  const toast = useToast()
  if (water.state.status !== 'ready') return null
  const { bottleMl, sipMl } = water.state.view.settings

  function add(ml: number) {
    const undo = water.add(ml)
    onDone()
    if (undo) toast(`+${formatVolume(ml)} de água.`, undefined, { label: 'Desfazer', run: undo })
  }

  return (
    <div className="block quick-water" role="group" aria-label="Água">
      <h3 className="muted">Água</h3>
      <div className="pills">
        <button type="button" className="pill" onClick={() => add(bottleMl)}>
          +{formatVolume(bottleMl)}
        </button>
        <button type="button" className="pill" onClick={() => add(sipMl)}>
          Gole
        </button>
      </div>
    </div>
  )
}
