import "server-only"

import { createServerClient, type CookieOptions } from "@supabase/ssr"
import type { NextRequest } from "next/server"

import {
  getAuthCookieOptions,
  getSupabaseEnvironment,
  hasAuthSessionCookie,
} from "./config"

type RefreshedCookie = {
  name: string
  value: string
  options: CookieOptions
}

export async function refreshSupabaseSession(request: NextRequest) {
  if (!hasAuthSessionCookie(request.cookies.getAll().map(({ name }) => name))) {
    return { cookies: [] as RefreshedCookie[], headers: {} as Record<string, string> }
  }

  const { url, publishableKey } = getSupabaseEnvironment()
  const cookieOptions = getAuthCookieOptions()
  let refreshedCookies: RefreshedCookie[] = []
  let responseHeaders: Record<string, string> = {}

  const supabase = createServerClient(url, publishableKey, {
    cookieOptions,
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value)
        })
        refreshedCookies = cookiesToSet
        responseHeaders = { ...headers }
      },
    },
  })

  await supabase.auth.getClaims()

  return { cookies: refreshedCookies, headers: responseHeaders }
}
