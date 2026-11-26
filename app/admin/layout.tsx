import type { ReactNode } from "react"
import { AuthenticatedShell } from "@/app/_composition/authenticated-shell"

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <AuthenticatedShell requireAdmin catalogRealtime>
      {children}
    </AuthenticatedShell>
  )
}
