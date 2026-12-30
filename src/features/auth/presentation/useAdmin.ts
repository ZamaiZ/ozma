/** Se a conta conectada é a administradora. A resposta só decide o que aparece: quem manda é o banco. */
import { useEffect, useState } from 'react'
import type { AuthGateway } from '../application/ports'
import { useAuth } from './context'

// uma pergunta por conta; a falha não fica guardada
const answers = new WeakMap<AuthGateway, Map<string, Promise<boolean>>>()

async function ask(gateway: AuthGateway): Promise<boolean> {
  const user = (await gateway.session())?.userId ?? ''
  const known = answers.get(gateway) ?? new Map<string, Promise<boolean>>()
  answers.set(gateway, known)
  let answer = known.get(user)
  if (!answer) {
    answer = gateway.isAdmin()
    known.set(user, answer)
    answer.catch(() => known.delete(user))
  }
  return answer
}

/** `admin: null` enquanto não se sabe; `failed` quando não deu para perguntar. */
export function useAdminState(): { admin: boolean | null; failed: boolean; retry(): void } {
  const { gateway } = useAuth()
  const [state, setState] = useState<{ admin: boolean | null; failed: boolean }>({ admin: null, failed: false })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let live = true
    ask(gateway).then(
      (admin) => live && setState({ admin, failed: false }),
      () => live && setState({ admin: null, failed: true }),
    )
    return () => void (live = false)
  }, [gateway, attempt])

  return {
    ...state,
    retry() {
      setState({ admin: null, failed: false })
      setAttempt((n) => n + 1)
    },
  }
}

export const useAdmin = (): boolean | null => useAdminState().admin
