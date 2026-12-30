import type { ReactNode } from 'react'
import { BrowserRouter } from 'react-router-dom'
import { supabaseAuthGateway } from '../features/auth/infrastructure/supabaseAuthGateway'
import { supabaseProfileRepository } from '../features/auth/infrastructure/supabaseProfileRepository'
import { AuthProvider } from '../features/auth/presentation/context'
import { createDayService } from '../features/day/application/dayService'
import { createSleepService } from '../features/day/application/sleepService'
import { createWaterService } from '../features/day/application/waterService'
import { supabaseDayRepository } from '../features/day/infrastructure/supabaseDayRepository'
import { supabaseSleepRepository } from '../features/day/infrastructure/supabaseSleepRepository'
import { supabaseWaterRepository } from '../features/day/infrastructure/supabaseWaterRepository'
import { DayProvider } from '../features/day/presentation/context'
import { MealProvider } from '../features/nutrition/presentation/context'
import { Motion } from '../shared/motion/Motion'
import { ToastProvider } from '../shared/overlay/Toast'
import { supabase } from '../shared/infra/supabase'

/** Onde as implementações são escolhidas: as telas só conhecem as portas. */
const auth = supabaseAuthGateway(supabase)
const profiles = supabaseProfileRepository(supabase)
const habits = supabaseDayRepository(supabase)
const day = createDayService(habits, () => new Date())
const waterLogs = supabaseWaterRepository(supabase)
const water = createWaterService(waterLogs, () => new Date())
const nights = supabaseSleepRepository(supabase)
const sleep = createSleepService(nights, () => new Date())
const loadMeals = () => import('./meals').then((m) => m.meals)
const exportParts = async () => ({
  habitos: await habits.exportAll(),
  agua: await waterLogs.exportAll(),
  sono: await nights.exportAll(),
  refeicoes: await (await import('./meals')).mealLogs.exportAll(),
})

export function Providers({ children }: { children: ReactNode }) {
  return (
    <BrowserRouter>
      <Motion>
        <AuthProvider gateway={auth} profiles={profiles} exportParts={exportParts}>
          <DayProvider service={day} water={water} sleep={sleep}>
            <MealProvider load={loadMeals} water={water}>
              <ToastProvider>{children}</ToastProvider>
            </MealProvider>
          </DayProvider>
        </AuthProvider>
      </Motion>
    </BrowserRouter>
  )
}
