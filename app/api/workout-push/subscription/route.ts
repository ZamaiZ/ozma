import { getWorkoutExecutionService } from "@/app/_composition/workout-executions"
import { workoutPushSubscriptionSchema, workoutPushUnsubscribeSchema } from "@/features/workouts/validation/push-schema"
import { workoutJsonBody, workoutResponse } from "@/features/workouts/infrastructure/http/workout-http"

export function GET() {
  return workoutResponse(async () => {
    const publicKey = process.env.WORKOUT_PUSH_VAPID_PUBLIC_KEY?.trim()
    return { publicKey: publicKey || null, configured: Boolean(publicKey) }
  }, { route: "/api/workout-push/subscription", operation: "read_push_configuration" })
}

export function POST(request: Request) {
  return workoutResponse(async () => {
    const subscription = workoutPushSubscriptionSchema.parse(await workoutJsonBody(request))
    await (await getWorkoutExecutionService({
      route: "/api/workout-push/subscription",
      operation: "subscribe_push",
      action: "subscribe",
      entity: "push_subscription",
    })).subscribePush({
      endpoint: subscription.endpoint,
      p256dh: subscription.keys.p256dh,
      auth: subscription.keys.auth,
    })
    return { subscribed: true }
  }, {
    route: "/api/workout-push/subscription",
    operation: "subscribe_push",
    action: "subscribe",
    entity: "push_subscription",
  })
}

export function DELETE(request: Request) {
  return workoutResponse(async () => {
    const input = workoutPushUnsubscribeSchema.parse(await workoutJsonBody(request))
    await (await getWorkoutExecutionService({
      route: "/api/workout-push/subscription",
      operation: "unsubscribe_push",
      action: "unsubscribe",
      entity: "push_subscription",
    })).unsubscribePush(input.endpoint)
    return { unsubscribed: true }
  }, {
    route: "/api/workout-push/subscription",
    operation: "unsubscribe_push",
    action: "unsubscribe",
    entity: "push_subscription",
  })
}
