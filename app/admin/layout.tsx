import type { ReactNode } from "react"
import { AuthenticatedShell } from "@/components/layout/authenticated-shell"

export default function AdminLayout({ children }: { children: ReactNode }) { return <AuthenticatedShell requireAdmin>{children}</AuthenticatedShell> }
