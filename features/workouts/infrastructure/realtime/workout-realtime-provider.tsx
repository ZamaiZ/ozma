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
      .on("broadcast", { event: "INSERT" }, scheduleRefresh)
      .on("broadcast", { event: "UPDATE" }, scheduleRefresh)
      .on("broadcast", { event: "DELETE" }, scheduleRefresh)
      .subscribe()

    function scheduleRefresh() {
      if (refreshTimer !== null) window.clearTimeout(refreshTimer)
      refreshTimer = window.setTimeout(() => {
        refreshTimer = null
        if (active) window.dispatchEvent(new CustomEvent("ozma:workout-changed", {
          detail: { entity: "workouts" },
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
