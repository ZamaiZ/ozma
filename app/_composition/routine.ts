import "server-only"

import { RoutineError } from "@/features/routine/application/errors"
import { createRoutineService } from "@/features/routine/application/use-cases/routine-service"
import { createSupabaseRoutineRepository } from "@/features/routine/infrastructure/supabase/routine-repository"
import { createSupabaseServerClient } from "@/infrastructure/supabase/server"

export async function getRoutineService() {
  const database = await createSupabaseServerClient()
  const { data, error } = await database.auth.getClaims()
  if (error || typeof data?.claims.sub !== "string")
    throw new RoutineError("Entre novamente para continuar.", "unauthenticated")

  return createRoutineService(
    createSupabaseRoutineRepository(database, data.claims.sub)
  )
}
