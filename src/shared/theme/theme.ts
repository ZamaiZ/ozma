import { useSyncExternalStore } from 'react'

export type ThemeChoice = 'light' | 'dark' | 'system'
export type Theme = 'light' | 'dark'

const KEY = 'ozma-theme'
const COLORS: Record<Theme, string> = { light: '#eaf4ee', dark: '#08100e' }

/** A escolha salva vale; `system`, nada ou um valor estranho seguem o aparelho. */
export function resolveTheme(saved: string | null, prefersDark: boolean): Theme {
  if (saved === 'light' || saved === 'dark') return saved
  return prefersDark ? 'dark' : 'light'
}

export function readChoice(storage: Pick<Storage, 'getItem'> | null): ThemeChoice | null {
  try {
    const saved = storage?.getItem(KEY)
    return saved === 'light' || saved === 'dark' || saved === 'system' ? saved : null
  } catch {
    return null // armazenamento bloqueado: segue o sistema
  }
}

function storage(): Storage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

const media = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null
const listeners = new Set<() => void>()
let choice: ThemeChoice = 'system'
let theme: Theme = 'light'

/** Marca o <html> e a cor da barra do navegador. */
function apply() {
  theme = resolveTheme(choice, media?.matches ?? false)
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = theme
    document.head.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.setAttribute('content', COLORS[theme])
  }
  listeners.forEach((l) => l())
}

export function setThemeChoice(next: ThemeChoice) {
  choice = next
  try {
    storage()?.setItem(KEY, next)
  } catch {
    /* sem persistência: vale só nesta visita */
  }
  apply()
}

export const getTheme = (): Theme => theme

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => void listeners.delete(l)
}

export const useTheme = (): Theme => useSyncExternalStore(subscribe, getTheme, () => 'light')
export const useThemeChoice = (): ThemeChoice => useSyncExternalStore(subscribe, () => choice, () => 'system')

// Aplica no carregamento, antes do primeiro render (a CSP não permite script solto no HTML).
if (media) {
  choice = readChoice(storage()) ?? 'system'
  apply()
  media.addEventListener('change', apply)
}
