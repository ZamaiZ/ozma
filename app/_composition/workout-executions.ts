import "server-only"

import { WorkoutError } from "@/features/workouts/application/errors"
import { createWorkoutExecutionService } from "@/features/workouts/application/use-cases/execution-service"
import { createSupabaseWorkoutExecutionRepository } from "@/features/workouts/infrastructure/supabase/execution-repository"
import { workoutUnavailableAt } from "@/features/workouts/infrastructure/supabase/workout-repository"
import { logServerDiagnostic } from "@/infrastructure/diagnostics/server"
import { createSupabaseServerClient } from "@/infrastructure/supabase/server"

export async function getWorkoutExecutionService(
  context: {
    route: string
    operation: string
    action: string
    entity: string
    operationId?: string
  }
) {
  let database: Awaited<ReturnType<typeof createSupabaseServerClient>>
  try {
    database = await createSupabaseServerClient()
  } catch (error) {
    throw workoutUnavailableAt("supabase_client.init", error, context)
  }

  const authStartedAt = Date.now()
  let claims: Awaited<ReturnType<typeof database.auth.getClaims>>
  try {
    claims = await database.auth.getClaims()
  } catch (error) {
    const diagnostic = logServerDiagnostic(
      {
        area: "workout",
        ...context,
        stage: "auth.getClaims.throw",
        durationMs: Date.now() - authStartedAt,
      },
      error
    )
    throw new WorkoutError(
      "Entre novamente para continuar.",
      "unauthenticated",
      [],
      diagnostic.diagnosticCode,
      diagnostic.diagnosticId,
      diagnostic.diagnosticStage,
      diagnostic.diagnosticOperation,
      diagnostic.diagnosticCategory,
      diagnostic.diagnosticCause,
      diagnostic.diagnosticReference
    )
  }
  if (claims.error) {
    const diagnostic = logServerDiagnostic(
      {
        area: "workout",
        ...context,
        stage: "auth.getClaims",
        durationMs: Date.now() - authStartedAt,
      },
      claims.error
    )
    throw new WorkoutError(
      "Entre novamente para continuar.",
      "unauthenticated",
      [],
      diagnostic.diagnosticCode,
      diagnostic.diagnosticId,
      diagnostic.diagnosticStage,
      diagnostic.diagnosticOperation,
      diagnostic.diagnosticCategory,
      diagnostic.diagnosticCause,
      diagnostic.diagnosticReference
    )
  }
  if (typeof claims.data?.claims.sub !== "string")
    throw new WorkoutError("Entre novamente para continuar.", "unauthenticated")

  return createWorkoutExecutionService(createSupabaseWorkoutExecutionRepository(database))
}
