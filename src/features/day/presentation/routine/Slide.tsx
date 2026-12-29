import { AnimatePresence, m } from 'motion/react'
import type { ReactNode } from 'react'
import { useEntrance } from '../../../../shared/motion/Motion'

/** Um bloco que abre e fecha na própria altura. */
export function Slide({ show, children }: { show: boolean; children: ReactNode }) {
  const from = useEntrance({ height: 0, opacity: 0 })
  return (
    <AnimatePresence initial={false}>
      {show && (
        <m.div className="slide" initial={from} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}>
          <div className="slide-in">{children}</div>
        </m.div>
      )}
    </AnimatePresence>
  )
}
