import "server-only"

import { WorkoutError } from "@/features/workouts/application/errors"
import { createWorkoutService } from "@/features/workouts/application/use-cases/workout-service"
import { createSupabaseWorkoutRepository } from "@/features/workouts/infrastructure/supabase/workout-repository"
import { createSupabaseServerClient } from "@/infrastructure/supabase/server"

export async function getWorkoutService() {
  const database = await createSupabaseServerClient()
  const { data, error } = await database.auth.getClaims()
  if (error || typeof data?.claims.sub !== "string")
    throw new WorkoutError("Entre novamente para continuar.", "unauthenticated")

  const repository = createSupabaseWorkoutRepository(database)
  return createWorkoutService(repository, repository)
}
