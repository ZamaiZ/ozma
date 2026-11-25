import { redirect } from "next/navigation"
import { cookies } from "next/headers"
import type { ReactNode } from "react"
import { getAuthenticatedUser } from "@/features/auth/server"
import { isPlatformAdmin } from "@/features/catalog/server"
import { getSupabaseEnvironment } from "@/lib/supabase/config"
import { CatalogRealtimeProvider } from "@/components/catalog/catalog-realtime-provider"
import { AppShell } from "./app-shell"

export async function AuthenticatedShell({ children, requireAdmin = false }: { children: ReactNode; requireAdmin?: boolean }) {
  const user = await getAuthenticatedUser()
  if (!user) redirect("/login")
  const admin = await isPlatformAdmin()
  if (requireAdmin && !admin) redirect("/")
  const name = user.user_metadata?.display_name
  const displayName = typeof name === "string" && name.trim() ? name.trim() : "Minha conta"
  const { url, publishableKey } = getSupabaseEnvironment()
  const defaultOpen = (await cookies()).get("sidebar_state")?.value !== "false"
  return <CatalogRealtimeProvider userId={user.id} supabaseUrl={url} publishableKey={publishableKey} mode="events"><AppShell admin={admin} displayName={displayName} defaultOpen={defaultOpen}>{children}</AppShell></CatalogRealtimeProvider>
}
