import { useCallback, useEffect, useRef, useState } from 'react'
import type { Profile } from '../application/ports'
import { useAuth } from './context'

type State = { status: 'loading' | 'error' } | { status: 'ready'; profile: Profile }

/** O perfil, atualizado quando muda em qualquer aparelho. */
export function useProfile() {
  const { profiles } = useAuth()
  const [state, setState] = useState<State>({ status: 'loading' })
  const asked = useRef(0)

  const load = useCallback(async () => {
    const request = ++asked.current
    try {
      const profile = await profiles.load()
      // uma resposta antiga não passa por cima de uma mais nova
      if (request === asked.current) setState({ status: 'ready', profile })
    } catch {
      if (request === asked.current) setState((s) => (s.status === 'ready' ? s : { status: 'error' }))
    }
  }, [profiles])

  useEffect(() => {
    void load()
    return profiles.watch(() => void load())
  }, [profiles, load])

  const retry = () => {
    setState({ status: 'loading' })
    void load()
  }

  /** Acabou de gravar: mostra o valor novo sem esperar o aviso do banco. */
  const set = (profile: Profile) => {
    asked.current++
    setState({ status: 'ready', profile })
  }

  return { state, retry, set }
}
