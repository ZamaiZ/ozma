import "server-only"

import { createAuthService } from "@/features/auth/application/use-cases/auth-service"
import { createSupabaseAuthProvider } from "@/features/auth/infrastructure/supabase/auth-provider"

export async function getAuthService() {
  const provider = await createSupabaseAuthProvider()
  return createAuthService(provider)
}
