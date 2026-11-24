import { redirect } from "next/navigation"

import { HomeScreen } from "@/components/home/home-screen"
import { getAuthenticatedUser } from "@/features/auth/server"

export default async function HomePage() {
  const user = await getAuthenticatedUser()
  if (!user) redirect("/login")

  const metadataName = user.user_metadata?.display_name
  const displayName =
    typeof metadataName === "string" && metadataName.trim().length > 0
      ? metadataName.trim().split(/\s+/)[0]
      : undefined

  return <HomeScreen displayName={displayName} />
}
