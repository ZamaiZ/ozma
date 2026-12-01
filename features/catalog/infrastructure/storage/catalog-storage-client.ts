import "server-only"

import { createClient } from "@supabase/supabase-js"
import { getSupabaseEnvironment } from "@/infrastructure/supabase/config"
import { catalogUnavailableAt } from "../supabase/catalog-admin"

export function catalogStorageService(
  context: {
    route?: string
    action?: string
    operation?: string
    entity?: string
    operationId?: string
  } = {}
) {
  const secret =
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  if (!secret)
    throw catalogUnavailableAt("storage_configuration", undefined, context)
  try {
    return createClient(getSupabaseEnvironment().url, secret, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    })
  } catch (error) {
    throw catalogUnavailableAt("storage_client.init", error, context)
  }
}
