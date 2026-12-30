import { useEffect, useState } from 'react'
import { FaArrowRightFromBracket } from 'react-icons/fa6'
import { NavLink, useLocation } from 'react-router-dom'
import { useAdmin } from '../../features/auth/presentation/useAdmin'
import { Reveal } from '../../shared/motion/Reveal'
import { Overlay } from '../../shared/overlay/Overlay'
import { ThemeSwitch } from '../../shared/theme/ThemeSwitch'
import { available, initials, MENU, readyRoutes } from './nav'

/** O avatar do topo (celular) e o menu que ele abre. */
export function AvatarMenu({ email, onSignOut }: { email: string; onSignOut: () => void }) {
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  const admin = useAdmin() === true

  useEffect(() => setOpen(false), [pathname])

  return (
    <>
      <button type="button" className="avatar" aria-haspopup="dialog" aria-expanded={open} aria-label="Menu e preferências" onClick={() => setOpen(true)}>
        <span aria-hidden="true">{initials(email)}</span>
      </button>
      <Overlay open={open} onClose={() => setOpen(false)} title="Menu" subtitle={email} variant="confirm">
        <div className="menu">
          {available(MENU, readyRoutes(admin)).map(({ to, label, icon: Icon }) => (
            <Reveal key={to}>
              {/* replace: a entrada que o painel abriu no histórico vira a da tela nova */}
              <NavLink
                to={to}
                replace
                className="menu-item"
                onClick={(e) => {
                  if (to !== pathname) return
                  e.preventDefault()
                  setOpen(false)
                }}
              >
                <Icon aria-hidden="true" /> {label}
              </NavLink>
            </Reveal>
          ))}
          <Reveal>
            <div className="theme-row">
              <span>Tema</span>
              <ThemeSwitch />
            </div>
          </Reveal>
          <Reveal>
            <button type="button" className="btn btn-ghost btn-block" onClick={onSignOut}>
              <FaArrowRightFromBracket aria-hidden="true" /> Sair
            </button>
          </Reveal>
        </div>
      </Overlay>
    </>
  )
}
