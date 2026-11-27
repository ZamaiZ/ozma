import { createClient } from "npm:@supabase/supabase-js@2"
import webpush from "npm:web-push@3.6.7"

type PushJob = {
  jobId: string
  sessionId: string
  dueAt: string
  expectedRevision: number
  ownerId: string
  operationId: string
  planName: string
  exerciseName: string | null
  subscription: { endpoint: string; p256dh: string; auth: string }
}

const jsonHeaders = { "Content-Type": "application/json", "Cache-Control": "no-store" }

Deno.serve(async (request) => {
  if (request.method !== "POST")
    return new Response(JSON.stringify({ message: "Method not allowed" }), { status: 405, headers: jsonHeaders })

  const expectedSecret = Deno.env.get("WORKOUT_PUSH_CRON_SECRET")
  const providedSecret = request.headers.get("x-cron-secret")
  if (!expectedSecret || !providedSecret || !constantTimeEqual(expectedSecret, providedSecret))
    return new Response(JSON.stringify({ message: "Unauthorized" }), { status: 401, headers: jsonHeaders })

  const supabaseUrl = Deno.env.get("SUPABASE_URL")
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")
  const vapidPublicKey = Deno.env.get("WORKOUT_PUSH_VAPID_PUBLIC_KEY")
  const vapidPrivateKey = Deno.env.get("WORKOUT_PUSH_VAPID_PRIVATE_KEY")
  const vapidSubject = Deno.env.get("WORKOUT_PUSH_VAPID_SUBJECT") || "mailto:suporte@ozma.app"
  if (!supabaseUrl || !serviceRoleKey || !vapidPublicKey || !vapidPrivateKey)
    return new Response(JSON.stringify({ message: "Push environment is incomplete" }), { status: 503, headers: jsonHeaders })

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  webpush.setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey)

  const { data, error } = await supabase.rpc("workout_push_claim", { p_limit: 50 })
  if (error)
    return new Response(JSON.stringify({ message: "Could not claim workout alarms" }), { status: 503, headers: jsonHeaders })

  const jobs = (data ?? []) as PushJob[]
  const results = await Promise.all(jobs.map((job) => deliverJob(supabase, job)))
  return new Response(JSON.stringify({ claimed: jobs.length, delivered: results.filter(Boolean).length }), {
    status: 200,
    headers: jsonHeaders,
  })
})

async function deliverJob(supabase: ReturnType<typeof createClient>, job: PushJob) {
  const payload = JSON.stringify({
    title: "Descanso concluído",
    body: `${job.exerciseName || job.planName} · hora de continuar`,
    tag: `workout-rest-${job.sessionId}-${job.dueAt}`,
    data: {
      ownerId: job.ownerId,
      sessionId: job.sessionId,
      expectedRevision: job.expectedRevision,
      operationId: job.operationId,
      dueAt: job.dueAt,
    },
  })

  try {
    await webpush.sendNotification(
      { endpoint: job.subscription.endpoint, keys: { p256dh: job.subscription.p256dh, auth: job.subscription.auth } },
      payload,
      { TTL: 120, urgency: "high" }
    )
    await supabase.rpc("workout_push_finish", { p_job_id: job.jobId, p_success: true, p_error: null })
    return true
  } catch (cause) {
    const error = cause as { statusCode?: number; message?: string }
    if (error.statusCode === 404 || error.statusCode === 410) {
      await supabase.rpc("workout_push_remove_endpoint", { p_endpoint: job.subscription.endpoint })
      await supabase.rpc("workout_push_finish", { p_job_id: job.jobId, p_success: true, p_error: null })
      return false
    }
    await supabase.rpc("workout_push_finish", {
      p_job_id: job.jobId,
      p_success: false,
      p_error: error.message || "Push delivery failed",
    })
    return false
  }
}

function constantTimeEqual(left: string, right: string) {
  const leftBytes = new TextEncoder().encode(left)
  const rightBytes = new TextEncoder().encode(right)
  if (leftBytes.length !== rightBytes.length) return false
  let difference = 0
  for (let index = 0; index < leftBytes.length; index += 1)
    difference |= leftBytes[index] ^ rightBytes[index]
  return difference === 0
}
