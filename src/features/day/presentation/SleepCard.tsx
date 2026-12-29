import { lazy, Suspense, useState } from 'react'
import { FaMoon, FaSun } from 'react-icons/fa6'
import { localTime } from '../../../shared/lib/day'
import { Reveal } from '../../../shared/motion/Reveal'
import type { Which } from '../application/dayService'
import { formatSlept, minutesSlept, nightDate, type SleepView, type Targets } from '../domain/sleep'
import { useSleepService } from './context'
import type { SleepDraft } from './SleepSheet'
import type { Sleep } from './useSleep'
import './body.css'

const SleepSheet = lazy(() => import('./SleepSheet'))
const time = (iso: string) => localTime(new Date(iso))
const targetsLabel = ({ sleep, wake }: Targets) => [sleep && `Dormir ${sleep}`, wake && `${sleep ? 'acordar' : 'Acordar'} ${wake}`].filter(Boolean).join(' · ') || 'Definir horários'

export function SleepCard({ sleep, which }: { sleep: Sleep; which: Which }) {
  const service = useSleepService()
  /** A folha de edição. `visit` troca a cada abertura, para ela nascer com o valor atual. */
  const [sheet, setSheet] = useState<{ visit: number; open: boolean; draft: SleepDraft } | null>(null)
  const openSheet = (draft: SleepDraft) => setSheet((s) => ({ visit: (s?.visit ?? 0) + 1, open: true, draft }))
  const { state } = sleep
  const view = state.status === 'ready' ? state.view : null
  const shown = view && (view.open ?? view.night)

  /** A noite que a folha edita. `now` preenche a hora de acordar de quem não registrou nada. */
  function nightDraft(current: SleepView, now?: string): SleepDraft {
    const { targets, day } = current
    const date = which === 'today' ? service.calendarDay() : day
    // "Acordei" sem registro fala da noite que termina hoje, não da que a tela ainda mostra
    const open = now ? null : current.open
    const night = now && current.night && nightDate(current.night) !== date ? null : current.night
    const known = open ?? night
    return {
      mode: 'night',
      date: night && !open ? nightDate(night)! : date,
      closing: !!open,
      slept: known ? time(known.sleptAt) : (targets.sleep ?? ''),
      woke: open ? '' : night ? time(night.wokeAt!) : (now ?? targets.wake ?? ''),
    }
  }

  async function act(current: SleepView, kind: 'wake' | 'sleep') {
    if (kind === 'sleep') return sleep.sleep()
    if ((await sleep.wake()) === 'needs-time') openSheet(nightDraft(current, localTime(service.now())))
  }

  return (
    <Reveal as="section" className="card sleep">
      <div className="card-head">
        <h2>Sono</h2>
        {view && (
          <button type="button" className="link-btn sleep-targets" aria-haspopup="dialog" onClick={() => openSheet({ mode: 'targets', sleep: view.targets.sleep ?? '', wake: view.targets.wake ?? '' })}>
            {targetsLabel(view.targets)}
          </button>
        )}
      </div>

      {state.status === 'loading' && (
        <p className="muted" role="status">
          Carregando…
        </p>
      )}
      {state.status === 'error' && (
        <>
          <p role="alert">Não foi possível carregar o sono.</p>
          <button type="button" className="btn btn-ghost btn-sm" onClick={sleep.retry}>
            Tentar de novo
          </button>
        </>
      )}

      {view && shown && (
        <button type="button" className="night" aria-haspopup="dialog" onClick={() => openSheet(nightDraft(view))}>
          <span className="sr-only">Editar a noite:</span>
          <FaMoon aria-hidden="true" />
          <span>{time(shown.sleptAt)}</span>
          <span className="night-line" aria-hidden="true" />
          {shown.wokeAt ? (
            <>
              <FaSun aria-hidden="true" />
              <span>{time(shown.wokeAt)}</span>
              <strong>{formatSlept(minutesSlept(shown)!)}</strong>
            </>
          ) : (
            <span className="muted">dormindo</span>
          )}
        </button>
      )}

      {view && which === 'today' && (
        <div className="sleep-actions">
          {(view.action === 'wake' ? (['wake', 'sleep'] as const) : (['sleep', 'wake'] as const)).map((kind, i) => (
            <button key={kind} type="button" className={i === 0 ? 'btn btn-primary btn-sm' : 'link-btn'} disabled={sleep.busy} onClick={() => void act(view, kind)}>
              {kind === 'wake' ? 'Acordei' : 'Fui dormir'}
            </button>
          ))}
        </div>
      )}
      {view && which === 'yesterday' && !shown && (
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => openSheet(nightDraft(view))}>
          Preencher a noite
        </button>
      )}

      {sheet && (
        <Suspense fallback={null}>
          <SleepSheet key={sheet.visit} open={sheet.open} draft={sheet.draft} onSave={sleep.save} onClose={() => setSheet((s) => s && { ...s, open: false })} />
        </Suspense>
      )}
    </Reveal>
  )
}
