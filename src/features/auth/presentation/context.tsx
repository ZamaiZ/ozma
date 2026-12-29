import { createContext, useContext, useMemo, type ReactNode } from 'react'
import type { AuthGateway, ProfileRepository } from '../application/ports'

type Services = { gateway: AuthGateway; profiles: ProfileRepository }

const Ctx = createContext<Services | null>(null)

export function AuthProvider({ gateway, profiles, children }: Services & { children: ReactNode }) {
  const value = useMemo(() => ({ gateway, profiles }), [gateway, profiles])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useAuth() {
  const value = useContext(Ctx)
  if (!value) throw new Error('useAuth fora do AuthProvider')
  return value
}
