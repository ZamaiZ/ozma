import { lazy, Suspense, useEffect, useState } from 'react'
import { FaCheck, FaPen } from 'react-icons/fa6'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Reveal } from '../../../shared/motion/Reveal'
import { useToast } from '../../../shared/overlay/Toast'
import { progress, type Row } from '../domain/today'
import { BLOCKS } from './blocks'
import { DayRing } from './DayRing'
import { FirstAccess } from './FirstAccess'
import type { Group } from './groups'
import { LogUseSheet, type UseDraft } from './LogUseSheet'
import { QuickWater } from './QuickWater'
import { SleepCard } from './SleepCard'
import { useSleep } from './useSleep'
import { useToday } from './useToday'
import { useWater } from './useWater'
import { WaterCard } from './WaterCard'
import './day.css'

const Composer = lazy(() => import('./routine/Composer'))

const dateLabel = (day: string) => new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${day}T12:00:00Z`))

type Toggle = (row: Row) => void

function Essential({ row, onToggle }: { row: Row; onToggle: Toggle }) {
  return (
    <li>
      <button type="button" className="habit" aria-pressed={row.done} onClick={() => onToggle(row)}>
        <span className="tick" aria-hidden="true">
          <FaCheck />
        </span>
        <span className="habit-title">{row.title}</span>
        {row.time && <span className="muted">{row.time}</span>}
      </button>
    </li>
  )
}

function Suggested({ rows, onToggle }: { rows: Row[]; onToggle: Toggle }) {
  return BLOCKS.map(({ value, label }) => {
    const list = rows.filter((r) => r.block === value)
    if (list.length === 0) return null
    return (
      <div key={value} className="block">
        <h3 className="muted">{label}</h3>
        <div className="pills">
          {list.map((row) => (
            <button key={row.id} type="button" className="pill" aria-pressed={row.done} onClick={() => onToggle(row)}>
              {row.done && <FaCheck aria-hidden="true" />}
              <span>{row.title}</span>
              {row.time && <span className="muted">{row.time}</span>}
            </button>
          ))}
        </div>
      </div>
    )
  })
}

export function TodayBoard() {
  const { state, which, setWhich, toggle, logUse, dayOf, reload, retry } = useToday()
  const toast = useToast()
  /** A gaveta de criação. `visit` troca a cada abertura, para ela nascer limpa. */
  const [composer, setComposer] = useState<{ visit: number; group: Group; open: boolean } | null>(null)
  const openComposer = (group: Group) => setComposer((c) => ({ visit: (c?.visit ?? 0) + 1, group, open: true }))
  const [sheet, setSheet] = useState<UseDraft | null>(null)
  /** O "+" foi tocado: a folha abre assim que o dia de hoje estiver na tela. */
  const [quick, setQuick] = useState(false)
  const view = state.status === 'ready' ? state.view : null
  const water = useWater(view?.day ?? null, which, () => void reload())
  const sleep = useSleep(view?.day ?? null, which, () => void reload())
  const { done, total } = view ? progress(view) : { done: 0, total: 0 }
  const onToggle: Toggle = (row) => view && toggle(view.day, row)

  // com um item só, ele já vem escolhido; com mais, escolher evita registrar no errado
  const openSheet = (itemId: string | null, quick = false) =>
    view && setSheet({ day: view.day, yesterday: which === 'yesterday', quick, itemId: itemId ?? (view.reduce.length === 1 ? view.reduce[0].id : null), trigger: null, note: '' })

  const location = useLocation()
  const navigate = useNavigate()
  const asked = !!(location.state as { registrar?: boolean } | null)?.registrar

  useEffect(() => {
    if (!asked) return
    // limpa antes de abrir: recarregar ou voltar não pode abrir a folha de novo
    navigate(location.pathname, { replace: true, state: null })
    setQuick(true)
    if (which !== 'today') setWhich('today')
  }, [asked])

  useEffect(() => {
    if (!quick || which !== 'today' || !view) return
    setQuick(false)
    openSheet(null, true)
  }, [quick, which, view])

  async function register(draft: UseDraft) {
    // a folha ficou aberta além da virada: quem registra confirma o dia antes
    const day = dayOf(draft.yesterday ? 'yesterday' : 'today')
    if (draft.day !== day) {
      setSheet({ ...draft, day })
      toast('O dia virou. Confira e registre de novo.', 'error')
      return void reload()
    }
    const label = view?.reduce.find((i) => i.id === draft.itemId)?.label
    setSheet(null)
    const undo = await logUse(draft.day, draft.itemId!, draft.trigger!, draft.note)
    // não gravou: a folha volta com o que foi escrito
    if (!undo) return setSheet((current) => current ?? draft)
    toast(label ? `Registrado: ${label}.` : 'Registrado.', undefined, { label: 'Desfazer', run: () => void undo() })
  }
  const first = !!view?.firstAccess
  const cards = first ? null : view
  const empty = !!cards && !cards.essentials.length && !cards.suggested.length && !cards.reduce.length
  const edit = (
    <Link to="/rotina" className="link-btn day-edit">
      <FaPen aria-hidden="true" /> Editar
    </Link>
  )

  return (
    <>
      <Reveal as="header" className="day-head">
        <div className="page-head">
          <p className="muted">{view ? dateLabel(view.day) : ' '}</p>
          <h1>{which === 'today' ? 'Hoje' : 'Ontem'}</h1>
          {!(which === 'today' && first) && (
            <button type="button" className="link-btn" onClick={() => setWhich(which === 'today' ? 'yesterday' : 'today')}>
              {which === 'today' ? 'Ver ontem' : 'Ver hoje'}
            </button>
          )}
        </div>
        {total > 0 && <DayRing done={done} total={total} />}
      </Reveal>

      {state.status === 'loading' && (
        <p className="loading" role="status">
          Carregando…
        </p>
      )}
      {state.status === 'error' && (
        <Reveal className="card empty">
          <p role="alert">Não foi possível carregar o dia.</p>
          <button type="button" className="btn btn-primary" onClick={retry}>
            Tentar de novo
          </button>
        </Reveal>
      )}

      {first && <FirstAccess onStart={() => openComposer('essential')} />}

      {cards && cards.essentials.length > 0 && (
        <Reveal as="section" className="card">
          <div className="card-head">
            <h2>Essenciais</h2>
            {edit}
          </div>
          <ul className="habits">
            {cards.essentials.map((row) => (
              <Essential key={row.id} row={row} onToggle={onToggle} />
            ))}
          </ul>
        </Reveal>
      )}
      {cards && <WaterCard water={water} which={which} />}
      {cards && <SleepCard sleep={sleep} which={which} />}
      {cards && cards.suggested.length > 0 && (
        <Reveal as="section" className="card">
          <div className="card-head">
            <h2>Sugeridos</h2>
          </div>
          <Suggested rows={cards.suggested} onToggle={onToggle} />
        </Reveal>
      )}
      {cards && cards.reduce.length > 0 && (
        <Reveal as="section" className="card">
          <div className="card-head">
            <h2>A reduzir</h2>
          </div>
          <div className="pills">
            {cards.reduce.map((item) => (
              <button key={item.id} type="button" className="pill" aria-haspopup="dialog" onClick={() => openSheet(item.id)}>
                <span>{item.label}</span>
                <span className="count">{item.uses}</span>
              </button>
            ))}
          </div>
        </Reveal>
      )}
      {cards && !empty && cards.essentials.length === 0 && edit}
      {empty && (
        <Reveal className="card empty">
          <p>Nada por aqui ainda.</p>
          <button type="button" className="btn btn-primary" onClick={() => openComposer('suggested')}>
            Adicionar
          </button>
        </Reveal>
      )}

      <LogUseSheet
        draft={sheet}
        items={view?.reduce ?? []}
        onChange={setSheet}
        onSubmit={(draft) => void register(draft)}
        onClose={() => setSheet(null)}
        quickTop={first ? null : <QuickWater water={water} onDone={() => setSheet(null)} />}
        onCreate={() => {
          setSheet(null)
          openComposer('reduce')
        }}
      />
      {composer && (
        <Suspense fallback={null}>
          <Composer key={composer.visit} open={composer.open} group={composer.group} onClose={() => setComposer((c) => c && { ...c, open: false })} onSaved={() => void reload()} />
        </Suspense>
      )}
    </>
  )
}
