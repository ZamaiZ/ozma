import "server-only"

import { WorkoutError } from "@/features/workouts/application/errors"
import { createWorkoutService } from "@/features/workouts/application/use-cases/workout-service"
import { createSupabaseWorkoutRepository } from "@/features/workouts/infrastructure/supabase/workout-repository"
import { logServerDiagnostic } from "@/infrastructure/diagnostics/server"
import { createSupabaseServerClient } from "@/infrastructure/supabase/server"

export async function getWorkoutService(
  requestContext: {
    route?: string
    operation?: string
    action?: string
    entity?: string
  } = {}
) {
  let database: Awaited<ReturnType<typeof createSupabaseServerClient>>
  try {
    database = await createSupabaseServerClient()
  } catch (error) {
    const diagnostic = logServerDiagnostic(
      {
        area: "workout",
        route: requestContext.route ?? "/api/workouts",
        stage: "supabase_client.init",
        action: requestContext.action,
        operation: requestContext.operation ?? "workout_access",
        entity: requestContext.entity,
      },
      error
    )
    throw new WorkoutError(
      "Treinos indisponíveis no momento. Tente novamente.",
      "unavailable",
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
  const authStartedAt = Date.now()
  let claims: Awaited<ReturnType<typeof database.auth.getClaims>>
  try {
    claims = await database.auth.getClaims()
  } catch (error) {
    const diagnostic = logServerDiagnostic(
      {
        area: "workout",
        route: requestContext.route ?? "/api/workouts",
        stage: "auth.getClaims",
        action: requestContext.action,
        operation: requestContext.operation ?? "workout_access",
        entity: requestContext.entity,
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
  const { data, error } = claims
  if (error) {
    const diagnostic = logServerDiagnostic(
      {
        area: "workout",
        route: requestContext.route ?? "/api/workouts",
        stage: "auth.getClaims",
        action: requestContext.action,
        operation: requestContext.operation ?? "workout_access",
        entity: requestContext.entity,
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
  if (typeof data?.claims.sub !== "string")
    throw new WorkoutError("Entre novamente para continuar.", "unauthenticated")

  const repository = createSupabaseWorkoutRepository(database, requestContext)
  return createWorkoutService(repository, repository)
}
