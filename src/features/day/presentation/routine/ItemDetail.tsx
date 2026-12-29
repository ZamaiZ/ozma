import { useEffect, useState } from 'react'
import { FaPen, FaTrash } from 'react-icons/fa6'
import { Reveal } from '../../../../shared/motion/Reveal'
import { Overlay } from '../../../../shared/overlay/Overlay'
import type { EditItem } from '../../application/dayService'
import type { History } from '../../domain/history'
import { blockOf } from '../blocks'
import { useDay } from '../context'
import { GROUPS, groupOf, iconOf, TRIGGER_LABELS } from '../groups'
import { labelOf } from './labels'

const short = (day: string) => new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${day}T12:00:00Z`))

function Stat({ value, label }: { value: string | number; label: string }) {
  return (
    <div className="stat">
      <b>{value}</b>
      <small>{label}</small>
    </div>
  )
}

function Past({ history, reduce }: { history: History; reduce: boolean }) {
  const { days, triggers } = history
  const inWindow = days.reduce((sum, d) => sum + d.count, 0)
  const top = triggers[0]?.count ?? 0
  const say = (count: number) => (reduce ? `${count} ${count === 1 ? 'uso' : 'usos'}` : count ? 'marcado' : 'sem marca')
  return (
    <>
      <Reveal className="stats">
        {reduce ? <Stat value={inWindow} label="usos em 30 dias" /> : <Stat value={`${history.marked} de ${history.counted}`} label={history.counted === 1 ? 'dia marcado' : 'dias marcados'} />}
        <Stat value={history.total} label="no total" />
      </Reveal>
      <Reveal className="history">
        <h3 className="muted">Últimos 30 dias</h3>
        <ul className="dots">
          {days.map((d, i) => (
            <li key={d.day} data-level={Math.min(d.count, 3)} data-before={d.before || undefined} style={{ ['--i' as string]: i }} title={`${short(d.day)}: ${d.before ? 'antes de existir' : say(d.count)}`}>
              <span className="sr-only">
                {short(d.day)}: {d.before ? 'antes de existir' : say(d.count)}
              </span>
            </li>
          ))}
        </ul>
        <p className="dots-axis muted">
          <span>{short(days[0].day)}</span>
          <span>Hoje</span>
        </p>
      </Reveal>
      {triggers.length > 0 && (
        <Reveal className="history">
          <h3 className="muted">O que mais veio antes</h3>
          {triggers.map(({ trigger, count }) => (
            <div key={trigger} className="bar">
              <span>{TRIGGER_LABELS[trigger]}</span>
              <b>{count}</b>
              <i style={{ ['--w' as string]: count / top }} />
            </div>
          ))}
        </Reveal>
      )}
    </>
  )
}

type Props = { item: EditItem; open: boolean; onClose: () => void; onEdit: () => void; onRemove: () => void }

/** O item aberto: o que ele é, o que já aconteceu com ele, e de onde se edita ou exclui. */
export function ItemDetail({ item, open, onClose, onEdit, onRemove }: Props) {
  const service = useDay()
  const [history, setHistory] = useState<History | 'error' | null>(null)
  const { id, kind } = item

  useEffect(() => {
    let alive = true
    const load = () =>
      void service.history({ id, kind }).then(
        (h) => alive && setHistory(h),
        () => alive && setHistory((h) => h ?? 'error'),
      )
    load()
    const stop = service.watch(load)
    return () => {
      alive = false
      stop()
    }
  }, [service, id, kind])

  const Icon = iconOf(kind, item.block)
  const when = [item.block && blockOf(item.block).label, item.time].filter(Boolean).join(' · ')

  return (
    <Overlay
      open={open}
      onClose={onClose}
      title="Detalhe"
      variant="drawer"
      footer={
        <>
          <button type="button" className="icon-btn is-danger" aria-label="Excluir" title="Excluir" onClick={onRemove}>
            <FaTrash aria-hidden="true" />
          </button>
          <span className="spacer" />
          <button type="button" className="btn btn-primary" onClick={onEdit}>
            <FaPen aria-hidden="true" /> Editar
          </button>
        </>
      }
    >
      <div className={kind === 'reduce' ? 'detail is-reduce' : 'detail'}>
        <Reveal className="detail-hero">
          <span className="hero-orb" aria-hidden="true">
            <Icon />
          </span>
          <h3>{labelOf(item)}</h3>
          <p className="tags">
            <span>{GROUPS.find((g) => g.value === groupOf(item))!.label}</span>
            {when && <span>{when}</span>}
            {item.change && <span>{item.change === 'enters' ? 'Entra amanhã' : 'Sai de Hoje amanhã'}</span>}
          </p>
        </Reveal>
        {history === null ? (
          <p className="muted" role="status">
            Carregando…
          </p>
        ) : history === 'error' ? (
          <p className="muted">Não foi possível carregar o histórico.</p>
        ) : (
          <Past history={history} reduce={kind === 'reduce'} />
        )}
      </div>
    </Overlay>
  )
}
