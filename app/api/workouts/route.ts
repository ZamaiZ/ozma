import { getWorkoutService } from "@/app/_composition/workouts"
import { workoutResponse, workoutJsonBody } from "@/features/workouts/infrastructure/http/workout-http"
import { workoutDraftSchema } from "@/features/workouts/validation/schema"
import { WorkoutError } from "@/features/workouts/application/errors"

export function GET() {
  const context = {
    route: "/api/workouts",
    operation: "list_workouts",
    action: "list",
    entity: "workout",
  }
  return workoutResponse(async () => (await getWorkoutService(context)).list(), context)
}

export function POST(request: Request) {
  const context = {
    route: "/api/workouts",
    operation: "create_workout",
    action: "create",
    entity: "workout",
  }
  return workoutResponse(async () => {
    const draft = workoutDraftSchema.parse(await workoutJsonBody(request))
    if (draft.id)
      throw new WorkoutError("Use a rota de edição para atualizar um treino.", "validation")
    return (await getWorkoutService(context)).save(draft)
  }, context)
}
