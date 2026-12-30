import { FaAngleLeft } from 'react-icons/fa6'
import { Link, NavLink } from 'react-router-dom'
import { useAdmin } from '../../features/auth/presentation/useAdmin'
import { BrandMark } from '../../shared/ui/BrandMark'
import { Wordmark } from '../../shared/ui/Wordmark'
import { AccountMenu } from './AccountMenu'
import { readyRoutes, sidebarGroups } from './nav'
import './sidebar.css'

type Props = { collapsed: boolean; onToggle: () => void; email: string; onSignOut: () => void }

/** Navegação do computador: telas em grupos, perfil no rodapé e a costura na divisa. */
export function Sidebar({ collapsed, onToggle, email, onSignOut }: Props) {
  const action = collapsed ? 'Expandir' : 'Recolher'
  const admin = useAdmin() === true
  return (
    <aside className={collapsed ? 'sb is-rail' : 'sb'}>
      <Link to="/" className="sb-brand" aria-label="Ozma: hoje">
        <BrandMark size={28} />
        <span className="sb-lbl">
          <Wordmark height={19} />
        </span>
      </Link>
      <nav className="sb-nav" aria-label="Navegação">
        {sidebarGroups(readyRoutes(admin)).map((group) => (
          <div className="sb-group" key={group.label}>
            <h2>{group.label}</h2>
            {group.items.map(({ to, label, icon: Icon }) => (
              <NavLink key={to} to={to} end={to === '/'} className="sb-link" aria-label={label} data-tip={collapsed ? label : undefined}>
                <Icon aria-hidden="true" />
                <span className="sb-lbl">{label}</span>
              </NavLink>
            ))}
          </div>
        ))}
      </nav>
      <div className="sb-foot">
        <AccountMenu email={email} collapsed={collapsed} onSignOut={onSignOut} />
      </div>
      <button type="button" className="sb-toggle" aria-label={`${action} menu`} aria-expanded={!collapsed} title={`${action} (Ctrl+B)`} onClick={onToggle}>
        <FaAngleLeft aria-hidden="true" />
      </button>
      <span className="sb-seam" aria-hidden="true" />
    </aside>
  )
}
