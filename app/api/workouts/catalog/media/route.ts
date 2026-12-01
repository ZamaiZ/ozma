import { z } from "zod"
import { getWorkoutService } from "@/app/_composition/workouts"
import { WorkoutError } from "@/features/workouts/application/errors"
import { workoutPrivateHeaders, workoutResponse } from "@/features/workouts/infrastructure/http/workout-http"

export function GET(request: Request) {
  const context = {
    route: "/api/workouts/catalog/media",
    operation: "read_workout_media",
    action: "read",
    entity: "media",
  }
  return workoutResponse(async () => {
    const params = new URL(request.url).searchParams
    const id = z.uuid().parse(params.get("id"))
    const posterValue = params.get("poster")
    if (posterValue !== null && posterValue !== "1")
      throw new WorkoutError("Prévia inválida.", "validation")
    const signedUrl = await (await getWorkoutService(context)).mediaUrl(
      id,
      posterValue === "1"
    )
    return new Response(null, {
      status: 307,
      headers: {
        ...workoutPrivateHeaders,
        Location: signedUrl,
        "Referrer-Policy": "no-referrer",
      },
    })
  }, context)
}
