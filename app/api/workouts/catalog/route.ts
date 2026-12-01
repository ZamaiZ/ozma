import { getWorkoutService } from "@/app/_composition/workouts"
import { workoutResponse } from "@/features/workouts/infrastructure/http/workout-http"

export function GET() {
  const context = {
    route: "/api/workouts/catalog",
    operation: "list_active_exercises",
    action: "list",
    entity: "exercise",
  }
  return workoutResponse(
    async () => (await getWorkoutService(context)).listActiveExercises(),
    context
  )
}
