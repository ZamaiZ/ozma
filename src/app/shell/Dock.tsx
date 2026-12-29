import { useRef } from 'react'
import { FaPlus } from 'react-icons/fa6'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useRefraction } from '../../shared/ui/refraction'
import { availableAt, DELIVERY, TABS } from './nav'

/** Menu flutuante do celular. */
export function Dock() {
  const ref = useRef<HTMLElement>(null)
  useRefraction(ref)
  const navigate = useNavigate()
  const { pathname } = useLocation()
  // já em Hoje, troca a entrada: tocar várias vezes não enche o histórico
  const register = () => navigate('/', { state: { registrar: true }, replace: pathname === '/' })
  return (
    <nav ref={ref} className="dock glass" aria-label="Navegação">
      {availableAt(TABS, DELIVERY).map(({ to, label, icon: Icon }) => (
        <NavLink key={to} to={to} end={to === '/'}>
          <Icon aria-hidden="true" />
          <span>{label}</span>
        </NavLink>
      ))}
      <button type="button" className="dock-add" aria-label="Registro rápido" onClick={register}>
        <FaPlus aria-hidden="true" />
      </button>
    </nav>
  )
}
