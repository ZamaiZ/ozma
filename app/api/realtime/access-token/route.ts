import { NextResponse } from "next/server"

import { createSupabaseServerClient } from "@/infrastructure/supabase/server"

function unauthorized() {
  return NextResponse.json(
    { error: "authenticated_session_required" },
    { status: 401, headers: { "Cache-Control": "private, no-store" } }
  )
}

export async function GET() {
  try {
    const supabase = await createSupabaseServerClient()
    const { data: claimsData, error: claimsError } = await supabase.auth.getClaims()
    const subject = claimsData?.claims?.sub

    if (claimsError || typeof subject !== "string") return unauthorized()

    const { data: sessionData, error: sessionError } =
      await supabase.auth.getSession()
    const session = sessionData.session

    if (
      sessionError ||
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
  } catch {
    return unauthorized()
  }
}
