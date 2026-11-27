import { getWorkoutExecutionService } from "@/app/_composition/workout-executions"
import { workoutPushSubscriptionSchema, workoutPushUnsubscribeSchema } from "@/features/workouts/validation/push-schema"
import { workoutJsonBody, workoutResponse } from "@/features/workouts/infrastructure/http/workout-http"

export function GET() {
  return workoutResponse(async () => {
    await getWorkoutExecutionService()
    const publicKey = process.env.WORKOUT_PUSH_VAPID_PUBLIC_KEY?.trim()
    return { publicKey: publicKey || null }
  })
}

export function POST(request: Request) {
  return workoutResponse(async () => {
    const subscription = workoutPushSubscriptionSchema.parse(await workoutJsonBody(request))
    await (await getWorkoutExecutionService()).subscribePush({
      endpoint: subscription.endpoint,
      p256dh: subscription.keys.p256dh,
      auth: subscription.keys.auth,
    })
    return { subscribed: true }
  })
}

export function DELETE(request: Request) {
  return workoutResponse(async () => {
    const input = workoutPushUnsubscribeSchema.parse(await workoutJsonBody(request))
    await (await getWorkoutExecutionService()).unsubscribePush(input.endpoint)
    return { unsubscribed: true }
  })
}
