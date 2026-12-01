import { getWorkoutService } from "@/app/_composition/workouts"
import { WorkoutError } from "@/features/workouts/application/errors"
import { workoutResponse, workoutJsonBody } from "@/features/workouts/infrastructure/http/workout-http"
import { workoutIdSchema, workoutDraftSchema } from "@/features/workouts/validation/schema"

type RouteContext = { params: Promise<{ id: string }> }

async function resolvedId(context: RouteContext) {
  return workoutIdSchema.parse((await context.params).id)
}

export function GET(_request: Request, context: RouteContext) {
  const diagnosticContext = {
    route: "/api/workouts/[id]",
    operation: "read_workout",
    action: "read",
    entity: "workout",
  }
  return workoutResponse(
    async () =>
      (await getWorkoutService(diagnosticContext)).get(await resolvedId(context)),
    diagnosticContext
  )
}

export function PATCH(request: Request, context: RouteContext) {
  const diagnosticContext = {
    route: "/api/workouts/[id]",
    operation: "update_workout",
    action: "update",
    entity: "workout",
  }
  return workoutResponse(async () => {
    const id = await resolvedId(context)
    const input = workoutDraftSchema.parse(await workoutJsonBody(request))
    if (input.id && input.id !== id)
      throw new WorkoutError("O treino informado não corresponde à rota.", "validation")
    return (await getWorkoutService(diagnosticContext)).save({ ...input, id })
  }, diagnosticContext)
}

export function DELETE(_request: Request, context: RouteContext) {
  const diagnosticContext = {
    route: "/api/workouts/[id]",
    operation: "delete_workout",
    action: "delete",
    entity: "workout",
  }
  return workoutResponse(async () => {
    await (await getWorkoutService(diagnosticContext)).delete(await resolvedId(context))
    return { deleted: true }
  }, diagnosticContext)
}
