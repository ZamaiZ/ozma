import type { ReactNode } from 'react'
import { BrowserRouter } from 'react-router-dom'
import { supabaseAuthGateway } from '../features/auth/infrastructure/supabaseAuthGateway'
import { supabaseProfileRepository } from '../features/auth/infrastructure/supabaseProfileRepository'
import { AuthProvider } from '../features/auth/presentation/context'
import { createDayService } from '../features/day/application/dayService'
import { supabaseDayRepository } from '../features/day/infrastructure/supabaseDayRepository'
import { DayProvider } from '../features/day/presentation/context'
import { Motion } from '../shared/motion/Motion'
import { ToastProvider } from '../shared/overlay/Toast'
import { supabase } from '../shared/infra/supabase'

/** Onde as implementações são escolhidas: as telas só conhecem as portas. */
const auth = supabaseAuthGateway(supabase)
const profiles = supabaseProfileRepository(supabase)
const habits = supabaseDayRepository(supabase)
const day = createDayService(habits, () => new Date())
const exportParts = async () => ({ habitos: await habits.exportAll() })

export function Providers({ children }: { children: ReactNode }) {
  return (
    <BrowserRouter>
      <Motion>
        <AuthProvider gateway={auth} profiles={profiles} exportParts={exportParts}>
          <DayProvider service={day}>
            <ToastProvider>{children}</ToastProvider>
          </DayProvider>
        </AuthProvider>
      </Motion>
    </BrowserRouter>
  )
}
