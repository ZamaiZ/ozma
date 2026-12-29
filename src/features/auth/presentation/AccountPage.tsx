import { useState } from 'react'
import { FaArrowRightFromBracket, FaKey } from 'react-icons/fa6'
import { Reveal } from '../../../shared/motion/Reveal'
import { Overlay } from '../../../shared/overlay/Overlay'
import { useToast } from '../../../shared/overlay/Toast'
import { ThemeSwitch } from '../../../shared/theme/ThemeSwitch'
import { useAuth } from './context'
import { DataSection } from './DataSection'
import { PasskeySection } from './PasskeySection'
import { PasswordForm } from './PasswordForm'
import { ProfileForm } from './ProfileForm'
import { useProfile } from './useProfile'
import './account.css'

export default function AccountPage() {
  const { gateway } = useAuth()
  const toast = useToast()
  const { state, retry, set } = useProfile()
  const [password, setPassword] = useState(false)

  return (
    <>
      <Reveal as="h1">Conta</Reveal>
      <Reveal as="section" className="card">
        <h2>Perfil</h2>
        {state.status === 'ready' ? (
          <ProfileForm profile={state.profile} onSaved={set} />
        ) : state.status === 'loading' ? (
          <p className="muted" role="status">
            Carregando…
          </p>
        ) : (
          <>
            <p className="alert" role="alert">
              Não foi possível carregar o perfil.
            </p>
            <button type="button" className="btn btn-ghost btn-block" onClick={retry}>
              Tentar de novo
            </button>
          </>
        )}
      </Reveal>
      <Reveal as="section" className="card">
        <h2>Aparência</h2>
        <div className="theme-row">
          <span>Tema</span>
          <ThemeSwitch />
        </div>
      </Reveal>
      <Reveal as="section" className="card">
        <h2>Segurança</h2>
        <button type="button" className="btn btn-ghost btn-block" onClick={() => setPassword(true)}>
          <FaKey aria-hidden="true" /> Trocar senha
        </button>
        <PasskeySection />
      </Reveal>
      <Reveal as="section" className="card">
        <h2>Seus dados</h2>
        <DataSection />
      </Reveal>
      <Reveal>
        <button type="button" className="btn btn-ghost btn-block" onClick={() => void gateway.signOut().catch(() => {})}>
          <FaArrowRightFromBracket aria-hidden="true" /> Sair
        </button>
      </Reveal>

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
