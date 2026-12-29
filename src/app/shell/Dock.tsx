import { useRef } from 'react'
import { NavLink } from 'react-router-dom'
import { useRefraction } from '../../shared/ui/refraction'
import { availableAt, DELIVERY, TABS } from './nav'

/** Menu flutuante do celular. */
export function Dock() {
  const ref = useRef<HTMLElement>(null)
  useRefraction(ref)
  return (
    <nav ref={ref} className="dock glass" aria-label="Navegação">
      {availableAt(TABS, DELIVERY).map(({ to, label, icon: Icon }) => (
        <NavLink key={to} to={to} end={to === '/'}>
          <Icon aria-hidden="true" />
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  )
}
