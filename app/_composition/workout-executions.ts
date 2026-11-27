import "server-only"

import { WorkoutError } from "@/features/workouts/application/errors"
import { createWorkoutExecutionService } from "@/features/workouts/application/use-cases/execution-service"
import { createSupabaseWorkoutExecutionRepository } from "@/features/workouts/infrastructure/supabase/execution-repository"
import { createSupabaseServerClient } from "@/infrastructure/supabase/server"

export async function getWorkoutExecutionService() {
  const database = await createSupabaseServerClient()
  const { data, error } = await database.auth.getClaims()
  if (error || typeof data?.claims.sub !== "string")
    throw new WorkoutError("Entre novamente para continuar.", "unauthenticated")
  return createWorkoutExecutionService(createSupabaseWorkoutExecutionRepository(database))
}
