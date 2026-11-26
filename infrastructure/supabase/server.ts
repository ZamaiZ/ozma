import "server-only"

import { createServerClient } from "@supabase/ssr"
import { cookies } from "next/headers"

import { getAuthCookieOptions, getSupabaseEnvironment } from "./config"

export async function createSupabaseServerClient() {
  const { url, publishableKey } = getSupabaseEnvironment()
  const cookieStore = await cookies()

  return createServerClient(url, publishableKey, {
    cookieOptions: getAuthCookieOptions(),
    auth: {
      experimental: { passkey: true },
    },
    cookies: {
      getAll() {
        return cookieStore.getAll()
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options)
          })
        } catch {
          // Server Components can read sessions; proxy.ts refreshes their cookies.
        }
      },
    },
  })
}
