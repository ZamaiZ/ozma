import { useEffect, useState, type FormEvent } from 'react'
import { FaKey } from 'react-icons/fa6'
import { Link, useNavigate } from 'react-router-dom'
import { Reveal } from '../../../shared/motion/Reveal'
import { PasswordInput } from '../../../shared/ui/PasswordInput'
import type { AuthFailure } from '../application/ports'
import { authMessage } from '../domain/messages'
import { passwordProblem } from '../domain/password'
import { AuthFrame } from './AuthFrame'
import { useAuth } from './context'

/** Aberta pelo link de "Esqueci a senha": o link já entra com a sessão. */
export default function NewPasswordPage() {
  const { gateway } = useAuth()
  const navigate = useNavigate()
  const [session, setSession] = useState<boolean | null>(null)
  const [password, setPassword] = useState('')
  const [again, setAgain] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    // sem rede, mostra o formulário: salvar é que vai dizer o que houve
    gateway.session().then((s) => alive && setSession(!!s), () => alive && setSession(true))
    return () => {
      alive = false
    }
  }, [gateway])

  const problem = passwordProblem(password, again)
  const ready = !problem && !pending && session === true

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!ready) return
    setPending(true)
    setError(null)
    try {
      await gateway.updatePassword(password)
      navigate('/', { replace: true })
    } catch (err) {
      setError(authMessage(err as AuthFailure))
      setPending(false)
    }
  }

  return (
    <AuthFrame title="Senha nova">
      {session === false ? (
        <>
          <p className="alert" role="alert">
            Este link expirou. Peça outro na tela de entrada.
          </p>
          <Reveal className="auth-links">
            <Link className="link-btn" to="/login">
              Voltar para a entrada
            </Link>
          </Reveal>
        </>
      ) : (
        <form className="form" onSubmit={(e) => void submit(e)}>
          <Reveal>
            <PasswordInput label="Nova senha" value={password} onChange={setPassword} autoComplete="new-password" />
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
              <FaKey aria-hidden="true" /> {pending ? 'Salvando…' : 'Salvar senha'}
            </button>
          </Reveal>
        </form>
      )}
    </AuthFrame>
  )
}
