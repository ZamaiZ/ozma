import "server-only"

import { createSupabaseServerClient } from "@/infrastructure/supabase/server"

export async function isPlatformAdmin() {
  try {
    const supabase = await createSupabaseServerClient()
    const { data, error } = await supabase.auth.getClaims()
    if (error || typeof data?.claims?.sub !== "string") return false
    const role = await supabase.rpc("is_platform_admin")
    return !role.error && role.data === true
  } catch {
    return false
  }
}
