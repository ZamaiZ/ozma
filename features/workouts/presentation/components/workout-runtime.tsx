"use client"

import { useEffect } from "react"

export function WorkoutRuntime() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return
    let active = true
    void navigator.serviceWorker.register("/sw.js", { scope: "/" }).then(() => {
      if (active) window.dispatchEvent(new Event("ozma:workout-service-worker-ready"))
    }).catch(() => {
      if (active) window.dispatchEvent(new Event("ozma:workout-service-worker-unavailable"))
    })

    function onMessage(event: MessageEvent) {
      if (event.data?.type === "workout-action-result")
        window.dispatchEvent(new CustomEvent("ozma:workout-action-result", { detail: event.data }))
    }
    navigator.serviceWorker.addEventListener("message", onMessage)
    return () => {
      active = false
      navigator.serviceWorker.removeEventListener("message", onMessage)
    }
  }, [])

  return null
}
