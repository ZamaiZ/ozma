import { getWorkoutService } from "@/app/_composition/workouts"
import { workoutResponse, workoutJsonBody } from "@/features/workouts/infrastructure/http/workout-http"
import { workoutDraftSchema } from "@/features/workouts/validation/schema"
import { WorkoutError } from "@/features/workouts/application/errors"

export function GET() {
  return workoutResponse(async () => (await getWorkoutService()).list())
}

export function POST(request: Request) {
  return workoutResponse(async () => {
    const draft = workoutDraftSchema.parse(await workoutJsonBody(request))
    if (draft.id)
      throw new WorkoutError("Use a rota de edição para atualizar um treino.", "validation")
    return (await getWorkoutService()).save(draft)
  })
}
