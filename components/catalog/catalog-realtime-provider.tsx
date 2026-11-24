"use client"

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react"
import { useRouter } from "next/navigation"
import type { REALTIME_SUBSCRIBE_STATES } from "@supabase/supabase-js"

import { createSupabaseBrowserClient } from "@/lib/supabase/browser"

const CatalogRealtimeContext = createContext({ connected: false })

export function CatalogRealtimeProvider({
  userId,
  supabaseUrl,
  publishableKey,
  children,
}: {
  userId: string
  supabaseUrl: string
  publishableKey: string
  children: ReactNode
}) {
  const router = useRouter()
  const [connection, setConnection] = useState<{
    userId: string
    connected: boolean
  } | null>(null)
  const connected = connection?.userId === userId && connection.connected

  useEffect(() => {
    let active = true
    let refreshTimer: number | null = null
    const supabase = createSupabaseBrowserClient(
      userId,
      supabaseUrl,
      publishableKey
    )
    const channel = supabase
      .channel("catalog:global", { config: { private: true } })
      .on("broadcast", { event: "INSERT" }, scheduleRefresh)
      .on("broadcast", { event: "UPDATE" }, scheduleRefresh)
      .on("broadcast", { event: "DELETE" }, scheduleRefresh)
      .subscribe((status: REALTIME_SUBSCRIBE_STATES) => {
        if (!active) return
        setConnection({ userId, connected: status === "SUBSCRIBED" })
        if (status === "SUBSCRIBED") scheduleRefresh()
      })

    function scheduleRefresh() {
      if (refreshTimer !== null) window.clearTimeout(refreshTimer)
      refreshTimer = window.setTimeout(() => {
        refreshTimer = null
        if (active) router.refresh()
      }, 180)
    }

    function onVisibilityChange() {
      if (document.visibilityState === "visible") router.refresh()
    }

    document.addEventListener("visibilitychange", onVisibilityChange)

    return () => {
      active = false
      if (refreshTimer !== null) window.clearTimeout(refreshTimer)
      document.removeEventListener("visibilitychange", onVisibilityChange)
      void supabase.removeChannel(channel)
    }
  }, [publishableKey, router, supabaseUrl, userId])

  const value = useMemo(() => ({ connected }), [connected])
  return (
    <CatalogRealtimeContext.Provider value={value}>
      {children}
    </CatalogRealtimeContext.Provider>
  )
}

export function CatalogRealtimeIndicator() {
  const { connected } = useContext(CatalogRealtimeContext)

  return (
    <span
      className="catalog-live-status"
      role="status"
      aria-live="polite"
      aria-label={connected ? "Catálogo conectado em tempo real" : "Conectando ao catálogo"}
    >
      <span
        className="catalog-live-status__dot"
        data-connected={connected ? "true" : "false"}
        aria-hidden="true"
      />
      <span>{connected ? "Ao vivo" : "Conectando"}</span>
    </span>
  )
}
