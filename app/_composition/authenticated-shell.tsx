import { redirect } from "next/navigation"
import { cookies } from "next/headers"
import type { ReactNode } from "react"
import { LogoutForm } from "@/features/auth/presentation/components/logout-form"
import {
  PasskeyManagerProvider,
  PasskeyManagerTrigger,
} from "@/features/auth/presentation/components/passkey-manager"
import { isPlatformAdmin } from "@/features/catalog/infrastructure/supabase/admin"
import {
  getPasskeyAllowedOrigins,
  getSupabaseEnvironment,
} from "@/infrastructure/supabase/config"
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
  const passkeyResult = await auth.listPasskeys()
  const passkeys = passkeyResult.ok ? passkeyResult.data : []
  const admin = await isPlatformAdmin()
  if (requireAdmin && !admin) redirect("/")
  const displayName = user.displayName ?? "Minha conta"
  const defaultOpen = (await cookies()).get("sidebar_state")?.value !== "false"
  const shell = (
    <PasskeyManagerProvider
      userId={user.id}
      initialPasskeys={passkeys}
      initialError={passkeyResult.ok ? null : passkeyResult.code}
      shouldPrompt={passkeyResult.ok && passkeys.length === 0}
      allowedOrigins={getPasskeyAllowedOrigins()}
    >
      <AppShell
        admin={admin}
        displayName={displayName}
        defaultOpen={defaultOpen}
        accountActions={
          <>
            <PasskeyManagerTrigger />
            <LogoutForm />
          </>
        }
      >
        {children}
      </AppShell>
    </PasskeyManagerProvider>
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
