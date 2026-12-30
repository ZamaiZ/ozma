import { useRef } from 'react'

/** O botão troca de refeição ao marcar: um toque duplo não pode marcar também a seguinte. */
export function useTapGuard(ms = 500) {
  const last = useRef(-Infinity)
  return () => {
    const now = performance.now()
    if (now - last.current < ms) return false
    last.current = now
    return true
  }
}
