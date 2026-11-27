import { getWorkoutExecutionService } from "@/app/_composition/workout-executions"
import {
  workoutExecutionCommandSchema,
  workoutExecutionSessionIdSchema,
} from "@/features/workouts/validation/execution-schema"
import type { WorkoutExecutionCommand } from "@/features/workouts/application/contracts/execution"
import { workoutJsonBody, workoutResponse } from "@/features/workouts/infrastructure/http/workout-http"

export function GET(request: Request) {
  return workoutResponse(async () => {
    const service = await getWorkoutExecutionService()
    const sessionId = new URL(request.url).searchParams.get("sessionId")
    if (sessionId) return service.get(workoutExecutionSessionIdSchema.parse(sessionId))
    return service.list()
  })
}

export function POST(request: Request) {
  return workoutResponse(async () => {
    const input = workoutExecutionCommandSchema.parse(await workoutJsonBody(request)) as WorkoutExecutionCommand
    return (await getWorkoutExecutionService()).command(input)
  })
}
