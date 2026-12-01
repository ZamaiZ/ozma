import { NextResponse } from "next/server"

import { createSupabaseServerClient } from "@/infrastructure/supabase/server"
import { logServerDiagnostic } from "@/infrastructure/diagnostics/server"

const route = "/api/realtime/access-token"
const operation = "issue_realtime_access_token"

function unauthorized() {
  return NextResponse.json(
    { error: "authenticated_session_required" },
    { status: 401, headers: { "Cache-Control": "private, no-store" } }
  )
}

function diagnosticFailure(stage: string, error: unknown, status = 503) {
  const diagnostic = logServerDiagnostic(
    {
      area: "realtime",
      route,
      stage,
      operation,
      action: "authorize",
      entity: "realtime_access_token",
    },
    error
  )
  return NextResponse.json(
    {
      error:
        status === 401
          ? "authenticated_session_required"
          : "realtime_access_token_unavailable",
      diagnosticId: diagnostic.diagnosticId,
      diagnosticStage: diagnostic.diagnosticStage,
      diagnosticOperation: diagnostic.diagnosticOperation,
      diagnosticCategory: diagnostic.diagnosticCategory,
      ...(diagnostic.diagnosticCode ? { diagnosticCode: diagnostic.diagnosticCode } : {}),
      ...(diagnostic.diagnosticCause ? { diagnosticCause: diagnostic.diagnosticCause } : {}),
      ...(diagnostic.diagnosticReference
        ? { diagnosticReference: diagnostic.diagnosticReference }
        : {}),
    },
    { status, headers: { "Cache-Control": "private, no-store" } }
  )
}

export async function GET() {
  let supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>
  try {
    supabase = await createSupabaseServerClient()
  } catch (error) {
    return diagnosticFailure("supabase_client.init", error)
  }

  let claimsResult: Awaited<ReturnType<typeof supabase.auth.getClaims>>
  try {
    claimsResult = await supabase.auth.getClaims()
  } catch (error) {
    return diagnosticFailure("auth.getClaims.throw", error)
  }
  const subject = claimsResult.data?.claims?.sub
  if (claimsResult.error) {
    const status = claimsResult.error.status === 401 || claimsResult.error.status === 403 ? 401 : 503
    return diagnosticFailure("auth.getClaims", claimsResult.error, status)
  }
  if (typeof subject !== "string") return unauthorized()

  let sessionResult: Awaited<ReturnType<typeof supabase.auth.getSession>>
  try {
    sessionResult = await supabase.auth.getSession()
  } catch (error) {
    return diagnosticFailure("auth.getSession.throw", error)
  }
  const session = sessionResult.data.session
  if (sessionResult.error) {
    const status = sessionResult.error.status === 401 || sessionResult.error.status === 403 ? 401 : 503
    return diagnosticFailure("auth.getSession", sessionResult.error, status)
  }
  if (
    !session ||
    session.user.id !== subject ||
    typeof session.expires_at !== "number"
  ) {
    return unauthorized()
  }

  return NextResponse.json(
    {
      accessToken: session.access_token,
      expiresAt: session.expires_at,
      userId: subject,
    },
    { headers: { "Cache-Control": "private, no-store" } }
  )
}
