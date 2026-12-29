import { useEffect, useState, type FormEvent } from 'react'
import { FaUserPlus } from 'react-icons/fa6'
import { Link, useNavigate } from 'react-router-dom'
import { Reveal } from '../../../shared/motion/Reveal'
import { PasswordInput } from '../../../shared/ui/PasswordInput'
import type { AuthFailure } from '../application/ports'
import { authMessage } from '../domain/messages'
import { normalizeEmail, passwordProblem } from '../domain/password'
import { AuthFrame } from './AuthFrame'
import { useAuth } from './context'

export default function RegisterPage() {
  const { gateway } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(true)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [again, setAgain] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)

  useEffect(() => {
    let alive = true
    // só decide o aviso: o formulário aparece sempre, porque quem barra é o banco
    gateway.signupOpen().then((o) => alive && setOpen(o), () => {})
    return () => {
      alive = false
    }
  }, [gateway])

  const address = normalizeEmail(email)
  const problem = passwordProblem(password, again)
  const ready = !!address && !problem && !pending

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!ready) return
    setPending(true)
    setError(null)
    try {
      if ((await gateway.signUp(address, password)) === 'signed-in') return navigate('/', { replace: true })
      setSent(true)
    } catch (err) {
      setError(authMessage(err as AuthFailure))
    } finally {
      setPending(false)
    }
  }

  const back = (
    <Reveal className="auth-links">
      <Link className="link-btn" to="/login">
        Voltar para a entrada
      </Link>
    </Reveal>
  )

  return (
    <AuthFrame title="Criar conta">
      {sent ? (
        <>
          <p className="notice" role="status">
            Confira o seu e-mail para confirmar a conta.
          </p>
          {back}
        </>
      ) : (
        <form className="form" onSubmit={(e) => void submit(e)}>
          {!open && <p className="notice">Só e-mails liberados conseguem criar a conta.</p>}
          <Reveal>
            <label className="field">
              <span>E-mail</span>
              <input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
          </Reveal>
          <Reveal>
            <PasswordInput label="Senha" value={password} onChange={setPassword} autoComplete="new-password" />
          </Reveal>
          <Reveal className="form">
            <PasswordInput label="Confirmar senha" value={again} onChange={setAgain} autoComplete="new-password" />
            {again && problem && <small className="field-error">{problem}</small>}
          </Reveal>
          {error && (
            <p role="alert" className="alert">
              {error}
            </p>
          )}
          <Reveal>
            <button type="submit" className="btn btn-primary btn-block" disabled={!ready}>
              <FaUserPlus aria-hidden="true" /> {pending ? 'Criando…' : 'Criar conta'}
            </button>
          </Reveal>
          {back}
        </form>
      )}
    </AuthFrame>
  )
}
