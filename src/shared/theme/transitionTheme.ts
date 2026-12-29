import { flushSync } from 'react-dom'
import { setThemeChoice, type ThemeChoice } from './theme'

export type Anchor = { x: number; y: number }

type ViewTransitionDocument = Document & { startViewTransition?: (update: () => void) => { finished: Promise<void> } }

export const anchorOf = (el: Pick<HTMLElement, 'getBoundingClientRect'>): Anchor => {
  const r = el.getBoundingClientRect()
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
}

/**
 * Troca o tema com uma revelação circular a partir de `anchor` (View Transitions API).
 * Sem suporte: fade curto de cores. Com movimento reduzido: troca direta.
 */
export function transitionTheme(next: ThemeChoice, anchor?: Anchor) {
  const root = document.documentElement
  const doc = document as ViewTransitionDocument
  const apply = () => setThemeChoice(next)

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return apply()

  if (typeof doc.startViewTransition !== 'function') {
    root.classList.add('is-theme-switching')
    apply()
    window.setTimeout(() => root.classList.remove('is-theme-switching'), 400)
    return
  }

  const w = window.innerWidth
  const h = window.innerHeight
  const x = anchor?.x ?? w / 2
  const y = anchor?.y ?? h / 2
  root.style.setProperty('--reveal-x', `${x}px`)
  root.style.setProperty('--reveal-y', `${y}px`)
  root.style.setProperty('--reveal-radius', `${Math.ceil(Math.hypot(Math.max(x, w - x), Math.max(y, h - y)))}px`)
  const clear = () => ['--reveal-x', '--reveal-y', '--reveal-radius'].forEach((p) => root.style.removeProperty(p))

  try {
    void doc.startViewTransition(() => flushSync(apply)).finished.then(clear, clear)
  } catch {
    clear()
    apply()
  }
}
