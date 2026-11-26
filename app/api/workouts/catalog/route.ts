import { getWorkoutService } from "@/app/_composition/workouts"
import { workoutResponse } from "@/features/workouts/infrastructure/http/workout-http"

export function GET() {
  return workoutResponse(async () => (await getWorkoutService()).listActiveExercises())
}
