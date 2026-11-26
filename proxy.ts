import { NextResponse, type NextRequest } from "next/server"

import { hasAuthSessionCookie } from "@/infrastructure/supabase/config"
import { refreshSupabaseSession } from "@/infrastructure/supabase/proxy"

function isStaticAsset(pathname: string) {
  if (pathname.startsWith("/_next/") || pathname === "/_next") return true

  const lastSegment = pathname.slice(pathname.lastIndexOf("/") + 1)
  return lastSegment.includes(".")
}

export async function proxy(request: NextRequest) {
  if (isStaticAsset(request.nextUrl.pathname)) {
    return NextResponse.next()
  }

  const hasSessionCookie = hasAuthSessionCookie(
    request.cookies.getAll().map(({ name }) => name)
  )
  let refreshResult: Awaited<ReturnType<typeof refreshSupabaseSession>> | null =
    null

  if (hasSessionCookie) {
    try {
      refreshResult = await refreshSupabaseSession(request)
    } catch {
      // Page and action boundaries still validate identity and fail closed.
    }
  }

  const response = NextResponse.next({ request })

  refreshResult?.cookies.forEach(({ name, value, options }) => {
    response.cookies.set(name, value, options)
  })

  Object.entries(refreshResult?.headers ?? {}).forEach(([name, value]) => {
    response.headers.set(name, value)
  })

  if (hasSessionCookie)
    response.headers.set("Cache-Control", "private, no-store")

  return response
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)"],
}
