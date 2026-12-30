import { useEffect, useState } from 'react'
import { FaArrowRightFromBracket, FaCircleHalfStroke, FaCircleInfo, FaFingerprint, FaKey } from 'react-icons/fa6'
import { Reveal } from '../../../shared/motion/Reveal'
import { Confirm } from '../../../shared/overlay/Confirm'
import { Overlay } from '../../../shared/overlay/Overlay'
import { useToast } from '../../../shared/overlay/Toast'
import { ThemeSwitch } from '../../../shared/theme/ThemeSwitch'
import type { ProfileInput } from '../domain/profile'
import { useAuth } from './context'
import { Credits } from './Credits'
import { ExportRow, WipeCard } from './DataSection'
import { PasskeySection, usePasskeys } from './PasskeySection'
import { PasswordForm } from './PasswordForm'
import { ProfileForm } from './ProfileForm'
import { ProfileHero } from './ProfileHero'
import { SettingsRow } from './SettingsRow'
import { useProfile } from './useProfile'
import './account.css'

type Drawer = { name: 'profile'; focus?: keyof ProfileInput } | { name: 'password' } | { name: 'keys' } | { name: 'credits' }

export default function AccountPage() {
  const { gateway } = useAuth()
  const toast = useToast()
  const { state, retry, set } = useProfile()
  const passkeys = usePasskeys()
  const [email, setEmail] = useState('')
  const [drawer, setDrawer] = useState<Drawer | null>(null)
  const [dirty, setDirty] = useState(false)
  const [discarding, setDiscarding] = useState(false)

  useEffect(() => {
    let alive = true
    gateway.session().then((s) => alive && setEmail(s?.email ?? ''), () => {})
    return () => {
      alive = false
    }
  }, [gateway])

  const close = () => {
    setDrawer(null)
    setDirty(false)
    setDiscarding(false)
  }
  const keys = Array.isArray(passkeys.keys) ? passkeys.keys.length : passkeys.keys === 'error' ? 'Ver' : '…'

  return (
    <>
      <Reveal as="h1">Conta</Reveal>

      <Reveal as="section" className="card id-card" aria-label="Seu perfil">
        {state.status === 'ready' ? (
          <ProfileHero profile={state.profile} email={email} onEdit={(focus) => setDrawer({ name: 'profile', focus })} />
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

      <Reveal as="section" className="card group">
        <h2>Segurança</h2>
        <ul className="set-list">
          <SettingsRow icon={FaKey} title="Senha" value="Trocar" onClick={() => setDrawer({ name: 'password' })} />
          {passkeys.supported ? (
            <SettingsRow icon={FaFingerprint} title="Chaves de acesso" hint="Digital ou rosto" value={keys} onClick={() => setDrawer({ name: 'keys' })} />
          ) : (
            <SettingsRow icon={FaFingerprint} title="Chaves de acesso" hint="Este navegador não oferece chaves de acesso." />
          )}
        </ul>
      </Reveal>

      <Reveal as="section" className="card group">
        <h2>Preferências e dados</h2>
        <ul className="set-list">
          <SettingsRow icon={FaCircleHalfStroke} title="Tema escuro" value={<ThemeSwitch />} />
          <ExportRow />
          <SettingsRow icon={FaCircleInfo} title="Créditos" onClick={() => setDrawer({ name: 'credits' })} />
        </ul>
      </Reveal>

      <Reveal as="section" className="card group is-danger" aria-label="Apagar os dados">
        <WipeCard />
      </Reveal>

      <Reveal className="sign-out">
        <button type="button" className="btn" onClick={() => void gateway.signOut().catch(() => {})}>
          <FaArrowRightFromBracket aria-hidden="true" />
          Sair
        </button>
      </Reveal>

      <Overlay
        open={drawer?.name === 'profile'}
        onClose={close}
        canClose={() => {
          if (dirty) setDiscarding(true)
          return !dirty
        }}
        title="Editar perfil"
        variant="drawer"
      >
        {state.status === 'ready' && (
          <ProfileForm profile={state.profile} focus={drawer?.name === 'profile' ? drawer.focus : undefined} onSaved={set} onDone={close} onDirtyChange={setDirty} />
        )}
      </Overlay>
      <Confirm open={discarding} title="Descartar alterações?" message="O que você mudou no perfil não foi salvo." confirmLabel="Descartar" danger onConfirm={close} onClose={() => setDiscarding(false)} />

      <Overlay open={drawer?.name === 'password'} onClose={close} title="Trocar senha" variant="drawer">
        <PasswordForm
          onDone={() => {
            close()
            toast('Senha alterada.')
          }}
        />
      </Overlay>

      <Overlay open={drawer?.name === 'keys'} onClose={close} title="Chaves de acesso" variant="drawer">
        <PasskeySection keys={passkeys.keys} load={passkeys.load} />
      </Overlay>

      <Overlay open={drawer?.name === 'credits'} onClose={close} title="Créditos" variant="drawer">
        <Credits />
      </Overlay>
    </>
  )
}
