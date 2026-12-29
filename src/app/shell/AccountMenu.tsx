import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { FaArrowRightFromBracket, FaChevronUp, FaCircleHalfStroke, FaKey, FaUser } from 'react-icons/fa6'
import { NavLink, useLocation } from 'react-router-dom'
import { PasswordForm } from '../../features/auth/presentation/PasswordForm'
import { useProfile } from '../../features/auth/presentation/useProfile'
import { Overlay } from '../../shared/overlay/Overlay'
import { useToast } from '../../shared/overlay/Toast'
import { useBackClose } from '../../shared/overlay/useBackClose'
import { ThemeSwitch } from '../../shared/theme/ThemeSwitch'
import { initials } from './nav'
import './sidebar.css'

type Props = { email: string; collapsed: boolean; onSignOut: () => void }

/** O perfil no rodapé da barra lateral e o popover que ele abre. */
export function AccountMenu({ email, collapsed, onSignOut }: Props) {
  const [open, setOpen] = useState(false)
  const [password, setPassword] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const { pathname } = useLocation()
  const { state } = useProfile()
  const toast = useToast()

  const profileName = state.status === 'ready' ? state.profile.name : ''
  const name = profileName || email || 'Conta'
  const avatar = (
    <span className="avatar" aria-hidden="true">
      {initials(profileName || email)}
    </span>
  )
  const identity = (
    <>
      <b title={name}>{name}</b>
      {email && email !== name && <small title={email}>{email}</small>}
    </>
  )

  // fechar sem sair da tela: o item focado some, então o foco volta ao perfil
  const dismiss = () => {
    trigger.current?.focus()
    setOpen(false)
  }

  useBackClose(open, dismiss)
  useEffect(() => setOpen(false), [pathname])

  useEffect(() => {
    if (!open) return
    root.current?.querySelector<HTMLElement>('.sb-pop button')?.focus({ preventScroll: true })
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dismiss()
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const toAccount = (e: MouseEvent) => {
    if (pathname !== '/conta') return
    e.preventDefault()
    dismiss()
  }

  const changePassword = () => {
    // o painel devolve o foco a quem o tinha: o item do popover some, o perfil fica
    dismiss()
    setPassword(true)
  }

  return (
    <>
      <div
        className="sb-account"
        ref={root}
        onBlur={(e) => {
          // saiu com Tab: fecha
          if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false)
        }}
      >
        <button
          ref={trigger}
          type="button"
          className="sb-who"
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-label={profileName || email ? `${name}, conta e preferências` : 'Conta e preferências'}
          data-tip={collapsed ? 'Conta' : undefined}
          onClick={() => setOpen((o) => !o)}
        >
          {avatar}
          <span className="sb-id">{identity}</span>
          <FaChevronUp className="sb-chev" aria-hidden="true" />
        </button>
        {open && (
          <div className="sb-pop" role="dialog" aria-label="Conta">
            <div className="sb-pop-head">
              {avatar}
              <span className="sb-id">{identity}</span>
            </div>
            <div className="sb-pop-row">
              <FaCircleHalfStroke aria-hidden="true" />
              <span>Tema</span>
              <kbd>Ctrl Alt T</kbd>
              <ThemeSwitch />
            </div>
            {/* replace: a entrada que o popover abriu no histórico vira a da tela nova */}
            <NavLink to="/conta" replace className="sb-pop-row" onClick={toAccount}>
              <FaUser aria-hidden="true" />
              <span>Conta e dados</span>
            </NavLink>
            <button type="button" className="sb-pop-row" onClick={changePassword}>
              <FaKey aria-hidden="true" />
              <span>Alterar senha</span>
            </button>
            <div className="sb-sep" />
            <button type="button" className="sb-pop-row is-danger" onClick={onSignOut}>
              <FaArrowRightFromBracket aria-hidden="true" />
              <span>Sair</span>
            </button>
          </div>
        )}
      </div>
      <Overlay open={password} onClose={() => setPassword(false)} title="Trocar senha" variant="confirm">
        <PasswordForm
          onDone={() => {
            setPassword(false)
            toast('Senha alterada.')
          }}
        />
      </Overlay>
    </>
  )
}
