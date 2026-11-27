import { z } from "zod"

export const workoutPushSubscriptionSchema = z.object({
  endpoint: z.url().max(2048).refine((value) => value.startsWith("https://")),
  keys: z.object({
    p256dh: z.string().min(40).max(256),
    auth: z.string().min(12).max(128),
  }),
})

export const workoutPushUnsubscribeSchema = z.object({
  endpoint: z.url().max(2048).refine((value) => value.startsWith("https://")),
})
