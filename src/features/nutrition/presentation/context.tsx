import { createContext, useContext, useMemo, useRef, useState, type ReactNode } from 'react'
import type { WaterService } from '../../day/application/waterService'
import type { MealService } from '../application/mealService'
import { createOutbox, type Outbox } from './outbox'

type Water = Pick<WaterService, 'read' | 'watch'>
type Value = { service: () => Promise<MealService>; water: Water; outbox: Outbox }

const Ctx = createContext<Value | null>(null)

/** As refeições chegam sob demanda: `load` só é chamado quando uma tela precisa. */
export function MealProvider({ load, water, children }: { load: () => Promise<MealService>; water: Water; children: ReactNode }) {
  const cached = useRef<Promise<MealService> | null>(null)
  const [outbox] = useState(createOutbox)
  const value = useMemo<Value>(
    () => ({
      water,
      outbox,
      // uma falha (sem rede para baixar) não fica guardada: a próxima tentativa busca de novo
      service: () =>
        (cached.current ??= load().catch((error) => {
          cached.current = null
          throw error
        })),
    }),
    [load, water, outbox],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useMealContext() {
  const value = useContext(Ctx)
  if (!value) throw new Error('fora do MealProvider')
  return value
}
