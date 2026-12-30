import { lazy, Suspense } from 'react'
import { TodayBoard } from '../../features/day/presentation/TodayBoard'

// sem a parte de refeições (sem rede para baixar, por exemplo), o Hoje continua
const nothing = { default: () => null }
const NextMealCard = lazy(() => import('../../features/nutrition/presentation/NextMealCard').catch(() => nothing))
const QuickMeal = lazy(() => import('../../features/nutrition/presentation/QuickMeal').catch(() => nothing))

/** O Hoje com o que vem de outra funcionalidade: a próxima refeição e o "+" dela. */
export default function TodayPage() {
  return (
    <TodayBoard
      meal={(which) => (
        <Suspense fallback={null}>
          <NextMealCard which={which} />
        </Suspense>
      )}
      quickMeal={(close) => (
        <Suspense fallback={null}>
          <QuickMeal onDone={close} />
        </Suspense>
      )}
    />
  )
}
