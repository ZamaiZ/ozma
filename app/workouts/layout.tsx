import type { ReactNode } from "react"
import { AuthenticatedShell } from "@/app/_composition/authenticated-shell"
import { WorkoutClientComposition } from "@/app/_composition/workout-client"

export default function WorkoutsLayout({ children }: { children: ReactNode }) {
  return (
    <AuthenticatedShell>
      <WorkoutClientComposition>{children}</WorkoutClientComposition>
    </AuthenticatedShell>
  )
}
