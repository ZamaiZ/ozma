"use client"

import { useEffect, type ReactNode } from "react"
import { createSupabaseBrowserClient } from "@/infrastructure/supabase/browser"

export function WorkoutRealtimeProvider({
  ownerId,
  supabaseUrl,
  publishableKey,
  children,
}: {
  ownerId: string
  supabaseUrl: string
  publishableKey: string
  children: ReactNode
}) {
  useEffect(() => {
    let active = true
    let refreshTimer: number | null = null
    const supabase = createSupabaseBrowserClient(ownerId, supabaseUrl, publishableKey)
    const channel = supabase
      .channel(`workouts:${ownerId}`, { config: { private: true } })
      .on<{ entity?: string }>("broadcast", { event: "INSERT" }, (payload) => scheduleRefresh(payload))
      .on<{ entity?: string }>("broadcast", { event: "UPDATE" }, (payload) => scheduleRefresh(payload))
      .on<{ entity?: string }>("broadcast", { event: "DELETE" }, (payload) => scheduleRefresh(payload))
      .subscribe()

    function scheduleRefresh(payload?: { payload?: { entity?: string } }) {
      if (refreshTimer !== null) window.clearTimeout(refreshTimer)
      refreshTimer = window.setTimeout(() => {
        refreshTimer = null
        if (active) window.dispatchEvent(new CustomEvent("ozma:workout-changed", {
          detail: { entity: payload?.payload?.entity ?? null },
        }))
      }, 180)
    }

    function onVisibilityChange() {
      if (document.visibilityState === "visible") scheduleRefresh()
    }
    function onOnline() {
      scheduleRefresh()
    }

    window.addEventListener("online", onOnline)
    document.addEventListener("visibilitychange", onVisibilityChange)
    return () => {
      active = false
      if (refreshTimer !== null) window.clearTimeout(refreshTimer)
      window.removeEventListener("online", onOnline)
      document.removeEventListener("visibilitychange", onVisibilityChange)
      void supabase.removeChannel(channel)
    }
  }, [ownerId, publishableKey, supabaseUrl])

  return children
}
