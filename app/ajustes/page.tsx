import type { Metadata } from "next"
import { unstable_rethrow } from "next/navigation"
import { Suspense } from "react"

import { AuthenticatedShell } from "@/app/_composition/authenticated-shell"
import { getRoutineService } from "@/app/_composition/routine"
import {
  archiveItemAction,
  moveItemAction,
  saveItemAction,
  setCycleStartAction,
  setEssentialAction,
} from "@/app/actions/routine"
import type {
  SettingsActions,
  SettingsView,
} from "@/features/routine/application/contracts"
import { ItemsSettings } from "@/features/routine/presentation/components/items-settings"
import {
  ListSkeleton,
  LoadError,
} from "@/features/routine/presentation/components/load-status"

export const metadata: Metadata = { title: "Ajustes | Ozma" }

const actions: SettingsActions = {
  saveItem: saveItemAction,
  setEssential: setEssentialAction,
  archiveItem: archiveItemAction,
  moveItem: moveItemAction,
  setCycleStart: setCycleStartAction,
}

export default function SettingsPage() {
  return (
    <AuthenticatedShell>
      <Suspense fallback={<ListSkeleton label="Carregando os ajustes" />}>
        <Settings />
      </Suspense>
    </AuthenticatedShell>
  )
}

async function Settings() {
  let view: SettingsView
  try {
    const routine = await getRoutineService()
    view = await routine.readSettings()
  } catch (error) {
    unstable_rethrow(error)
    return <LoadError message="Não deu para carregar os ajustes." />
  }
  return <ItemsSettings view={view} actions={actions} />
}
