import type { Metadata } from "next"
import { redirect } from "next/navigation"

import { AdminCatalogView } from "@/components/catalog/catalog-view"
import { getCatalog, isPlatformAdmin } from "@/features/catalog/server"
import { getAuthenticatedUser } from "@/features/auth/server"
import { getSupabaseEnvironment } from "@/lib/supabase/config"

export const metadata: Metadata = {
  title: "Administração do catálogo | Ozma",
  description: "Cadastre grupos musculares e exercícios compartilhados.",
}

export default async function AdminCatalogPage() {
  const user = await getAuthenticatedUser()
  if (!user) redirect("/login")
  if (!(await isPlatformAdmin())) redirect("/")

  const catalog = await getCatalog()
  const { url, publishableKey } = getSupabaseEnvironment()
  const metadataName = user.user_metadata?.display_name
  const displayName =
    typeof metadataName === "string" && metadataName.trim().length > 0
      ? metadataName.trim().split(/\s+/)[0]
      : undefined

  return (
    <AdminCatalogView
      catalog={catalog}
      displayName={displayName}
      userId={user.id}
      supabaseUrl={url}
      publishableKey={publishableKey}
    />
  )
}
