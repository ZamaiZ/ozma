import { AnimatePresence, m } from 'motion/react'
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { FaCircleCheck, FaCircleExclamation } from 'react-icons/fa6'
import { useEntrance } from '../motion/Motion'
import './overlay.css'

type Action = { label: string; run: () => void }
type Show = (message: string, tone?: 'error', action?: Action) => void

const Ctx = createContext<Show>(() => {})

export const useToast = () => useContext(Ctx)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ id: number; message: string; tone?: 'error'; action?: Action } | null>(null)
  const show = useCallback<Show>((message, tone, action) => setToast({ id: Date.now(), message, tone, action }), [])

  const enter = useEntrance({ opacity: 0, y: 18, scale: 0.96 })

  useEffect(() => {
    if (!toast) return
    // com botão fica mais tempo: dá para ler e ainda tocar
    const t = setTimeout(() => setToast(null), toast.action ? 6000 : 4000)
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
                {toast.action && (
                  <button
                    type="button"
                    className="toast-action"
                    onClick={() => {
                      setToast(null)
                      toast.action!.run()
                    }}
                  >
                    {toast.action.label}
                  </button>
                )}
              </m.div>
            )}
          </AnimatePresence>
        </div>,
        document.body,
      )}
    </Ctx.Provider>
  )
}
