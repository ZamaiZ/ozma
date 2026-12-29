import { AnimatePresence, m, useDragControls } from 'motion/react'
import { Reorder } from 'motion/react-m'
import { FaChevronRight, FaGripVertical } from 'react-icons/fa6'
import { useEntrance } from '../../../../shared/motion/Motion'
import type { EditItem } from '../../application/dayService'
import { iconOf } from '../groups'
import { labelOf } from './labels'

type Open = (item: EditItem) => void

function Line({ item, onOpen }: { item: EditItem; onOpen: Open }) {
  const Icon = iconOf(item.kind, item.block)
  const note = item.change === 'enters' ? 'Entra amanhã' : item.change === 'leaves' ? 'Sai de Hoje amanhã' : null
  return (
    <button type="button" className="line-open" onClick={() => onOpen(item)}>
      <span className="orb" aria-hidden="true">
        <Icon />
      </span>
      <span className="line-text">
        <span className="line-title">{labelOf(item)}</span>
        {(item.time || note) && (
          <small>
            {item.time}
            {note && <em>{note}</em>}
          </small>
        )}
      </span>
      <FaChevronRight className="line-go" aria-hidden="true" />
    </button>
  )
}

const LEAVE = { opacity: 0, height: 0, marginBottom: -8 }

function Movable({ item, onOpen, movable }: { item: EditItem; onOpen: Open; movable: boolean }) {
  const controls = useDragControls()
  const from = useEntrance({ opacity: 0, height: 0 })
  return (
    <Reorder.Item
      value={item.id}
      className="line"
      dragListener={false}
      dragControls={controls}
      aria-label={movable ? `${labelOf(item)}. Espaço pega, setas movem.` : undefined}
      tabIndex={movable ? undefined : -1}
      initial={from}
      animate={{ opacity: 1, height: 'auto' }}
      exit={LEAVE}
      whileDrag={{ scale: 1.02 }}
    >
      <Line item={item} onOpen={onOpen} />
      {movable && (
        <span className="grip" aria-hidden="true" onPointerDown={(e) => controls.start(e)}>
          <FaGripVertical />
        </span>
      )}
    </Reorder.Item>
  )
}

/** As linhas de um período. Quem tem horário fica na ordem do relógio; o resto se arrasta. */
export function Rows({ items, onOpen, onReorder }: { items: EditItem[]; onOpen: Open; onReorder: (ids: string[]) => void }) {
  const from = useEntrance({ opacity: 0, height: 0 })
  const timed = items.filter((i) => i.time)
  const free = items.filter((i) => !i.time)
  return (
    <>
      {timed.length > 0 && (
        <ul className="lines">
          <AnimatePresence initial={false}>
            {timed.map((item) => (
              <m.li key={item.id} className="line" initial={from} animate={{ opacity: 1, height: 'auto' }} exit={LEAVE}>
                <Line item={item} onOpen={onOpen} />
              </m.li>
            ))}
          </AnimatePresence>
        </ul>
      )}
      {free.length > 0 && (
        <Reorder.Group as="ul" axis="y" className="lines" values={free.map((i) => i.id)} onReorder={onReorder}>
          <AnimatePresence initial={false}>
            {free.map((item) => (
              <Movable key={item.id} item={item} onOpen={onOpen} movable={free.length > 1} />
            ))}
          </AnimatePresence>
        </Reorder.Group>
      )}
    </>
  )
}
