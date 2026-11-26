import { NextResponse, type NextRequest } from "next/server"

import { getSupabaseEnvironment } from "@/infrastructure/supabase/config"
import { createSupabaseServerClient } from "@/infrastructure/supabase/server"

export async function GET(request: NextRequest) {
  let siteUrl: string

  try {
    siteUrl = getSupabaseEnvironment().siteUrl
  } catch {
    return NextResponse.json(
      { error: "Authentication is not configured." },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    )
  }

  const code = request.nextUrl.searchParams.get("code")
  const requestedNext = request.nextUrl.searchParams.get("next")
  const destination = requestedNext === "/reset-password" ? requestedNext : "/"

  if (!code) {
    return NextResponse.redirect(new URL("/login?notice=expired", siteUrl))
  }

  try {
    const supabase = await createSupabaseServerClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)

    if (error) {
      return NextResponse.redirect(new URL("/login?notice=expired", siteUrl))
    }

    return NextResponse.redirect(new URL(destination, siteUrl))
  } catch {
    return NextResponse.redirect(new URL("/login?notice=expired", siteUrl))
  }
}
