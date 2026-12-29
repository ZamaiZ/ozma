import { FaAngleLeft, FaAngleRight, FaArrowRightFromBracket, FaCircleHalfStroke } from 'react-icons/fa6'
import { NavLink } from 'react-router-dom'
import { ThemePicker } from '../../shared/theme/ThemePicker'
import { getTheme } from '../../shared/theme/theme'
import { anchorOf, transitionTheme } from '../../shared/theme/transitionTheme'
import { RingsMark } from '../../shared/ui/RingsMark'
import { availableAt, DELIVERY, MENU, TABS } from './nav'

type Props = { collapsed: boolean; onToggle: () => void; onSignOut: () => void }

/** Navegação do computador, com os mesmos itens do celular. */
export function Sidebar({ collapsed, onToggle, onSignOut }: Props) {
  return (
    <aside className="sidebar">
      <div className="brand">
        <RingsMark size={28} />
        <span className="side-label">Ozma</span>
      </div>
      <nav aria-label="Navegação">
        {[...availableAt(TABS, DELIVERY), ...availableAt(MENU, DELIVERY)].map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} end={to === '/'} className="side-item" title={collapsed ? label : undefined}>
            <Icon aria-hidden="true" />
            <span className="side-label">{label}</span>
          </NavLink>
        ))}
      </nav>
      <div className="side-foot">
        {collapsed ? (
          <button type="button" className="side-item" title="Alternar tema (Ctrl+Alt+T)" onClick={(e) => transitionTheme(getTheme() === 'dark' ? 'light' : 'dark', anchorOf(e.currentTarget))}>
            <FaCircleHalfStroke aria-hidden="true" />
            <span className="side-label">Tema</span>
          </button>
        ) : (
          <ThemePicker />
        )}
        <button type="button" className="side-item" title={collapsed ? 'Sair' : undefined} onClick={onSignOut}>
          <FaArrowRightFromBracket aria-hidden="true" />
          <span className="side-label">Sair</span>
        </button>
        <button type="button" className="side-item" aria-expanded={!collapsed} title={`${collapsed ? 'Expandir' : 'Recolher'} (Ctrl+B)`} onClick={onToggle}>
          {collapsed ? <FaAngleRight aria-hidden="true" /> : <FaAngleLeft aria-hidden="true" />}
          <span className="side-label">Recolher</span>
        </button>
      </div>
    </aside>
  )
}
