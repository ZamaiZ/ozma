import { AnimatePresence, m } from 'motion/react'
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { FaCircleCheck, FaCircleExclamation } from 'react-icons/fa6'
import { useEntrance } from '../motion/Motion'
import './overlay.css'

const Ctx = createContext<(message: string, tone?: 'error') => void>(() => {})

export const useToast = () => useContext(Ctx)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ id: number; message: string; tone?: 'error' } | null>(null)
  const show = useCallback((message: string, tone?: 'error') => setToast({ id: Date.now(), message, tone }), [])

  const enter = useEntrance({ opacity: 0, y: 18, scale: 0.96 })

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 4000)
    return () => clearTimeout(t)
  }, [toast])

  return (
    <Ctx.Provider value={show}>
      {children}
      {createPortal(
        <div className="toast-host" role="status">
          <AnimatePresence>
            {toast && (
              <m.div key={toast.id} className="toast" initial={enter} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 10 }} transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}>
                {toast.tone ? <FaCircleExclamation aria-hidden="true" /> : <FaCircleCheck aria-hidden="true" />} {toast.message}
              </m.div>
            )}
          </AnimatePresence>
        </div>,
        document.body,
      )}
    </Ctx.Provider>
  )
}
