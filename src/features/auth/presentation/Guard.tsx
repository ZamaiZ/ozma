import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { resolveAccess, type Access } from '../domain/access'
import { AuthFrame } from './AuthFrame'
import { useAuth } from './context'

/** Só mostra `children` para sessão válida de quem está na lista (RPC is_member). */
export function Guard({ children }: { children: ReactNode }) {
  const { gateway } = useAuth()
  const [access, setAccess] = useState<Access>('loading')
  // Ao negar, sair dispara o evento 'out'; ele não pode trocar a explicação por um redirecionamento.
  const denied = useRef(false)
  const alive = useRef(true)

  const check = useCallback(async () => {
    let hasSession = true
    let member: boolean | null = null
    let failed = false
    try {
      hasSession = !!(await gateway.session())
      if (hasSession) member = await gateway.isMember()
    } catch {
      failed = true
    }
    if (alive.current) setAccess((previous) => resolveAccess({ hasSession, member, failed, previous }))
  }, [gateway])

  useEffect(() => {
    alive.current = true
    void check()
    const off = gateway.onSessionChange((event) => {
      if (event === 'out' && !denied.current) setAccess('anon')
      if (event === 'in') {
        denied.current = false
        void check()
      }
    })
    const online = () => void check()
    window.addEventListener('online', online)
    return () => {
      alive.current = false
      off()
      window.removeEventListener('online', online)
    }
  }, [gateway, check])

  useEffect(() => {
    if (access !== 'denied') return
    denied.current = true
    gateway.signOut().catch(() => {})
  }, [access, gateway])

  if (access === 'loading')
    return (
      <p className="loading" role="status">
        Carregando…
      </p>
    )
  if (access === 'anon') return <Navigate to="/login" replace />
  if (access === 'offline')
    return (
      <AuthFrame title="Sem conexão">
        <p className="muted">Não foi possível confirmar o seu acesso agora.</p>
        <button
          type="button"
          className="btn btn-primary btn-block"
          onClick={() => {
            setAccess('loading')
            void check()
          }}
        >
          Tentar de novo
        </button>
      </AuthFrame>
    )
  if (access === 'denied')
    return (
      <AuthFrame title="Sem acesso">
        <p className="muted">Este e-mail não tem acesso a este app.</p>
        <Link className="btn btn-ghost btn-block" to="/login">
          Voltar para a entrada
        </Link>
      </AuthFrame>
    )
  return <>{children}</>
}
