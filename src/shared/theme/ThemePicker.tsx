import { FaCircleHalfStroke, FaMoon, FaSun } from 'react-icons/fa6'
import { Segmented, type SegmentedOption } from '../ui/Segmented'
import { useThemeChoice, type ThemeChoice } from './theme'
import { anchorOf, transitionTheme } from './transitionTheme'

const OPTIONS: SegmentedOption<ThemeChoice>[] = [
  { value: 'light', label: 'Claro', Icon: FaSun },
  { value: 'dark', label: 'Escuro', Icon: FaMoon },
  { value: 'system', label: 'Sistema', Icon: FaCircleHalfStroke },
]

/** Claro, escuro ou do sistema. O tema novo nasce como um círculo a partir do toque. */
export function ThemePicker() {
  const choice = useThemeChoice()
  return <Segmented label="Tema" options={OPTIONS} value={choice} onChange={(next, at) => transitionTheme(next, anchorOf(at))} />
}
