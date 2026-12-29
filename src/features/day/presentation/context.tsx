import { createContext, useContext, type ReactNode } from 'react'
import type { DayService } from '../application/dayService'

const Ctx = createContext<DayService | null>(null)

export function DayProvider({ service, children }: { service: DayService; children: ReactNode }) {
  return <Ctx.Provider value={service}>{children}</Ctx.Provider>
}

export function useDay() {
  const value = useContext(Ctx)
  if (!value) throw new Error('useDay fora do DayProvider')
  return value
}
