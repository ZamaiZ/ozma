import { redirect } from "next/navigation"
import { cookies } from "next/headers"
import type { ReactNode } from "react"
import { LogoutForm } from "@/features/auth/presentation/components/logout-form"
import { isPlatformAdmin } from "@/features/catalog/infrastructure/supabase/admin"
import { getSupabaseEnvironment } from "@/infrastructure/supabase/config"
import { CatalogRealtimeProvider } from "@/features/catalog/infrastructure/realtime/catalog-realtime-provider"
import { getAuthService } from "./auth"
import { AppShell } from "@/components/layout/app-shell"

export async function AuthenticatedShell({
  children,
  requireAdmin = false,
  catalogRealtime = false,
}: {
  children: ReactNode
  requireAdmin?: boolean
  catalogRealtime?: boolean
}) {
  const auth = await getAuthService()
  const user = await auth.getAuthenticatedUser()
  if (!user) redirect("/login")
  const admin = await isPlatformAdmin()
  if (requireAdmin && !admin) redirect("/")
  const displayName = user.displayName ?? "Minha conta"
  const defaultOpen = (await cookies()).get("sidebar_state")?.value !== "false"
  const shell = (
    <AppShell
      admin={admin}
      displayName={displayName}
      defaultOpen={defaultOpen}
      accountActions={<LogoutForm />}
    >
      {children}
    </AppShell>
  )

  if (!catalogRealtime) return shell

  const { url, publishableKey } = getSupabaseEnvironment()
  return (
    <CatalogRealtimeProvider
      userId={user.id}
      supabaseUrl={url}
      publishableKey={publishableKey}
      mode="events"
    >
      {shell}
    </CatalogRealtimeProvider>
  )
}
