import type { Metadata } from "next"
import { unstable_rethrow } from "next/navigation"
import { Suspense } from "react"

import { AuthenticatedShell } from "@/app/_composition/authenticated-shell"
import { getRoutineService } from "@/app/_composition/routine"
import {
  closeDayAction,
  completeOnboardingAction,
  logUseAction,
  removeUseAction,
  saveItemAction,
  setDoneAction,
} from "@/app/actions/routine"
import type {
  DayActions,
  DayChoice,
  TodayView,
} from "@/features/routine/application/contracts"
import { TodayScreen } from "@/features/routine/presentation/components/today-screen"
import {
  ListSkeleton,
  LoadError,
} from "@/features/routine/presentation/components/load-status"

export const metadata: Metadata = { title: "Hoje | Ozma" }

const actions: DayActions = {
  setDone: setDoneAction,
  logUse: logUseAction,
  removeUse: removeUseAction,
  closeDay: closeDayAction,
  saveItem: saveItemAction,
  completeOnboarding: completeOnboardingAction,
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ dia?: string | string[] }>
}) {
  const day = (await searchParams).dia === "ontem" ? "yesterday" : "today"
  return (
    <AuthenticatedShell>
      <Suspense key={day} fallback={<ListSkeleton label="Carregando o dia" />}>
        <Today day={day} />
      </Suspense>
    </AuthenticatedShell>
  )
}

async function Today({ day }: { day: DayChoice }) {
  let view: TodayView
  try {
    const routine = await getRoutineService()
    view = await routine.readToday(day)
  } catch (error) {
    unstable_rethrow(error)
    return <LoadError message="Não deu para carregar o dia." />
  }
  return (
    <TodayScreen
      key={view.localDate}
      view={view}
      day={day}
      actions={actions}
    />
  )
}
