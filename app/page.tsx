import type { Metadata } from "next"
import { redirect } from "next/navigation"

import { CatalogView } from "@/components/catalog/catalog-view"
import { getCatalog, isPlatformAdmin } from "@/features/catalog/server"
import { getAuthenticatedUser } from "@/features/auth/server"
import { getSupabaseEnvironment } from "@/lib/supabase/config"

export const metadata: Metadata = {
  title: "Exercícios | Ozma",
  description: "Consulte exercícios organizados por grupo muscular.",
}

export default async function HomePage() {
  const user = await getAuthenticatedUser()
  if (!user) redirect("/login")
  if (await isPlatformAdmin()) redirect("/admin")

  const catalog = await getCatalog()
  const { url, publishableKey } = getSupabaseEnvironment()
  const metadataName = user.user_metadata?.display_name
  const displayName =
    typeof metadataName === "string" && metadataName.trim().length > 0
      ? metadataName.trim().split(/\s+/)[0]
      : undefined

  return (
    <CatalogView
      catalog={catalog}
      displayName={displayName}
      userId={user.id}
      supabaseUrl={url}
      publishableKey={publishableKey}
    />
  )
}
