import { FaMoon, FaSun } from 'react-icons/fa6'
import { useTheme } from './theme'
import { anchorOf, transitionTheme } from './transitionTheme'

/** Interruptor claro/escuro. O tema novo nasce como um círculo a partir do toque. */
export function ThemeSwitch() {
  const dark = useTheme() === 'dark'
  return (
    <button
      type="button"
      role="switch"
      className="theme-switch"
      aria-checked={dark}
      aria-label="Tema escuro"
      title={`Ativar tema ${dark ? 'claro' : 'escuro'} (Ctrl+Alt+T)`}
      onClick={(e) => transitionTheme(dark ? 'light' : 'dark', anchorOf(e.currentTarget))}
    >
      <FaSun aria-hidden="true" />
      <FaMoon aria-hidden="true" />
      <span className="theme-thumb" aria-hidden="true">
        {dark ? <FaMoon /> : <FaSun />}
      </span>
    </button>
  )
}
