import { AnimatePresence, m, useReducedMotion } from 'motion/react'
import { useEffect, useId, useRef } from 'react'
import type { IconType } from 'react-icons'
import { FaCheck, FaExclamation, FaPlus } from 'react-icons/fa6'
import { useEntrance } from '../../../../shared/motion/Motion'
import type { Status } from './drafts'

export type TrayItem = { key: string; label: string; Icon: IconType; status: Status; essential: boolean }

const LABEL: Record<Status, string> = { ready: 'Pronto', incomplete: 'Falta completar', empty: 'Em branco' }
const BADGE = { ready: FaCheck, incomplete: FaExclamation, empty: null }

/** Bandeja: cada item é um círculo com o ícone dele e um anel com o estado. */
export function Tray({ items, selected, onSelect, onAdd }: { items: TrayItem[]; selected: string; onSelect: (key: string) => void; onAdd?: () => void }) {
  const reduced = useReducedMotion() ?? false
  const mark = useId()
  const box = useRef<HTMLDivElement>(null)
  const pop = useEntrance({ scale: 0, opacity: 0 })
  const stamp = useEntrance({ scale: 0 })

  useEffect(() => {
    box.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView?.({ block: 'nearest', inline: 'nearest', behavior: reduced ? 'auto' : 'smooth' })
  }, [selected, items.length, reduced])

  return (
    <m.div ref={box} layoutScroll className="tray" role="group" aria-label="Itens">
      <AnimatePresence initial={false}>
        {items.map(({ key, label, Icon, status, essential }) => {
          const Badge = BADGE[status]
          return (
            <m.button
              key={key}
              layout
              type="button"
              data-key={key}
              className={`tray-item is-${status}${essential ? ' is-essential' : ''}`}
              aria-pressed={key === selected}
              aria-label={`${label}: ${LABEL[status]}`}
              title={`${label}: ${LABEL[status]}`}
              initial={pop}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 420, damping: 24 }}
              onClick={() => onSelect(key)}
            >
              {key === selected && <m.span layoutId={mark} className="tray-mark" transition={{ type: 'spring', duration: reduced ? 0 : 0.45, bounce: 0.25 }} />}
              <span className="tray-face">
                <Icon aria-hidden="true" />
              </span>
              {Badge && (
                <m.span key={status} className="tray-badge" initial={stamp} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 460, damping: 18 }}>
                  <Badge aria-hidden="true" />
                </m.span>
              )}
            </m.button>
          )
        })}
      </AnimatePresence>
      {onAdd && (
        <m.button layout type="button" className="tray-add" aria-label="Adicionar outro" title="Adicionar outro" onClick={onAdd}>
          <FaPlus aria-hidden="true" />
        </m.button>
      )}
    </m.div>
  )
}
