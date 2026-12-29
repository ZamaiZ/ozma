import { createContext, useContext, useMemo, type ReactNode } from 'react'
import type { DayService } from '../application/dayService'
import type { SleepService } from '../application/sleepService'
import type { WaterService } from '../application/waterService'

type Services = { service: DayService; water: WaterService; sleep: SleepService }

const Ctx = createContext<Services | null>(null)

export function DayProvider({ service, water, sleep, children }: Services & { children: ReactNode }) {
  const value = useMemo(() => ({ service, water, sleep }), [service, water, sleep])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

function useServices() {
  const value = useContext(Ctx)
  if (!value) throw new Error('fora do DayProvider')
  return value
}

export const useDay = () => useServices().service
export const useWaterService = () => useServices().water
export const useSleepService = () => useServices().sleep
