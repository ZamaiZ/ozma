import type { ReactNode } from "react"
import { AuthenticatedShell } from "@/app/_composition/authenticated-shell"

export default function WorkoutsLayout({ children }: { children: ReactNode }) {
  return (
    <AuthenticatedShell workoutTools>{children}</AuthenticatedShell>
  )
}
