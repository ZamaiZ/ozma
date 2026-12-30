import type { ReactNode } from 'react'
import { Overlay } from '../../../shared/overlay/Overlay'

/** A folha do "+": o que dá para registrar em um toque. */
export function QuickSheet({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  return (
    <Overlay open={open} onClose={onClose} title="Registrar" variant="drawer">
      {children}
    </Overlay>
  )
}
