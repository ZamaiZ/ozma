"use client"

import { createClient } from "@supabase/supabase-js"

type RealtimeAccessToken = {
  accessToken: string
  expiresAt: number
  userId: string
}

export function createSupabaseBrowserClient(
  expectedUserId: string,
  url: string,
  publishableKey: string
) {
  let cachedToken: RealtimeAccessToken | null = null

  return createClient(url, publishableKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
    accessToken: async () => {
      if (
        cachedToken?.userId === expectedUserId &&
        cachedToken.expiresAt * 1000 - Date.now() > 60_000
      ) {
        return cachedToken.accessToken
      }

      try {
        const response = await fetch("/api/realtime/access-token", {
          cache: "no-store",
          credentials: "same-origin",
          headers: { Accept: "application/json" },
        })

        if (!response.ok) {
          cachedToken = null
          return null
        }

        const token = (await response.json()) as RealtimeAccessToken
        if (
          token.userId !== expectedUserId ||
          typeof token.accessToken !== "string" ||
          typeof token.expiresAt !== "number"
        ) {
          cachedToken = null
          return null
        }

        cachedToken = token
        return token.accessToken
      } catch {
        cachedToken = null
        return null
      }
    },
  })
}
