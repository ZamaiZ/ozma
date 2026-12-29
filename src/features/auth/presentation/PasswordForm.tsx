import { useState, type FormEvent } from 'react'
import { FaKey } from 'react-icons/fa6'
import { PasswordInput } from '../../../shared/ui/PasswordInput'
import type { AuthFailure } from '../application/ports'
import { authMessage } from '../domain/messages'
import { passwordProblem } from '../domain/password'
import { useAuth } from './context'

/** Troca de senha: confere a atual, define a nova e pede a confirmação. */
export function PasswordForm({ onDone }: { onDone: () => void }) {
  const { gateway } = useAuth()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [again, setAgain] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const problem = passwordProblem(next, again, current)
  const ready = !!current && !problem && !pending

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!ready) return
    setPending(true)
    setError(null)
    try {
      const session = await gateway.session()
      if (!session) throw { message: 'sem sessão' }
      // A sessão aberta sozinha não prova que quem está no teclado conhece a senha.
      await gateway.signIn(session.email, current).catch((err: AuthFailure) => {
        throw err.code === 'invalid_credentials' ? { ...err, code: 'wrong_current' } : err
      })
      await gateway.updatePassword(next)
      onDone()
    } catch (err) {
      const failure = err as AuthFailure
      setError(failure.code === 'wrong_current' ? 'A senha atual está incorreta.' : authMessage(failure))
      setPending(false)
    }
  }

  return (
    <form className="form" onSubmit={(e) => void submit(e)}>
      <PasswordInput label="Senha atual" value={current} onChange={setCurrent} autoComplete="current-password" />
      <PasswordInput label="Nova senha" value={next} onChange={setNext} autoComplete="new-password" />
      <PasswordInput label="Confirmar nova senha" value={again} onChange={setAgain} autoComplete="new-password" />
      {again && problem && <small className="field-error">{problem}</small>}
      {error && (
        <p role="alert" className="alert">
          {error}
        </p>
      )}
      <button type="submit" className="btn btn-primary btn-block" disabled={!ready}>
        <FaKey aria-hidden="true" /> {pending ? 'Salvando…' : 'Salvar nova senha'}
      </button>
    </form>
  )
}
