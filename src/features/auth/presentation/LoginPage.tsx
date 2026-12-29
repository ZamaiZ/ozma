import { useEffect, useState, type FormEvent } from 'react'
import { FaArrowRightToBracket, FaFingerprint } from 'react-icons/fa6'
import { Link, useNavigate } from 'react-router-dom'
import { Reveal } from '../../../shared/motion/Reveal'
import { PasswordInput } from '../../../shared/ui/PasswordInput'
import type { AuthFailure } from '../application/ports'
import { authMessage, passkeyMessage } from '../domain/messages'
import { normalizeEmail } from '../domain/password'
import { AuthFrame } from './AuthFrame'
import { useAuth } from './context'

export default function LoginPage() {
  const { gateway } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [signupOpen, setSignupOpen] = useState(false)
  const passkeys = typeof window.PublicKeyCredential !== 'undefined'
  const address = normalizeEmail(email)

  useEffect(() => {
    let alive = true
    gateway.session().then((s) => s && alive && navigate('/', { replace: true }), () => {})
    gateway.signupOpen().then((open) => alive && setSignupOpen(open), () => {})
    return () => {
      alive = false
    }
  }, [gateway, navigate])

  /** Uma ação por vez; o erro devolve os botões. */
  async function run(action: () => Promise<void>, message: (e: AuthFailure) => string | null) {
    if (pending) return
    setPending(true)
    setError(null)
    setNotice(null)
    try {
      await action()
    } catch (e) {
      setError(message(e as AuthFailure))
    } finally {
      setPending(false)
    }
  }

  const enter = () => navigate('/', { replace: true })

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!address || !password) return
    void run(async () => {
      await gateway.signIn(address, password)
      enter()
    }, authMessage)
  }

  /** Responde igual para qualquer e-mail: não revela quem tem conta. */
  function reset() {
    if (!address) return setError('Informe o e-mail primeiro.')
    void run(async () => {
      await gateway.sendPasswordReset(address)
      setNotice('Se este e-mail tiver conta, enviamos um link para definir uma senha nova.')
    }, authMessage)
  }

  return (
    <AuthFrame>
      <form className="form" onSubmit={submit}>
        <Reveal>
          <label className="field">
            <span>E-mail</span>
            <input type="email" autoComplete="username webauthn" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
        </Reveal>
        <Reveal>
          <PasswordInput label="Senha" value={password} onChange={setPassword} autoComplete="current-password" />
        </Reveal>
        {error && (
          <p role="alert" className="alert">
            {error}
          </p>
        )}
        <div role="status">{notice && <p className="notice">{notice}</p>}</div>
        <Reveal>
          <button type="submit" className="btn btn-primary btn-block" disabled={pending || !address || !password}>
            <FaArrowRightToBracket aria-hidden="true" /> {pending ? 'Aguarde…' : 'Entrar'}
          </button>
        </Reveal>
        {passkeys && (
          <Reveal>
            <button
              type="button"
              className="btn btn-ghost btn-block"
              disabled={pending}
              onClick={() =>
                void run(async () => {
                  await gateway.passkeys.signIn()
                  enter()
                }, passkeyMessage)
              }
            >
              <FaFingerprint aria-hidden="true" /> Entrar com digital
            </button>
          </Reveal>
        )}
        <Reveal className="auth-links">
          <button type="button" className="link-btn" disabled={pending} onClick={reset}>
            Esqueci a senha
          </button>
          {signupOpen && (
            <Link className="link-btn" to="/registro">
              Criar conta
            </Link>
          )}
        </Reveal>
      </form>
    </AuthFrame>
  )
}
