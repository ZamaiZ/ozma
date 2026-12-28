"use client"

import { useEffect, useState } from "react"

import {
  FOCUS_DEFAULT_MINUTES,
  FOCUS_MAXIMUM_MINUTES,
  focusDurations,
} from "../../application/focus"

/** Guarda o horário de início: o cronômetro sobrevive a recarregar a página. */
export type FocusSession = {
  itemId: string
  title: string
  localDate: string
  startedAt: number
  minutes: number
  notified?: boolean
}

const SESSION_KEY = "ozma:focus"
const DURATION_KEY = "ozma:focus-minutes"

// Armazenamento pode estar indisponível (modo privado): o bloco segue em memória.
function readStorage(key: string) {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

function writeStorage(key: string, value: string | null) {
  try {
    if (value === null) window.localStorage.removeItem(key)
    else window.localStorage.setItem(key, value)
  } catch {}
}

function readSession(): FocusSession | null {
  try {
    const value = JSON.parse(readStorage(SESSION_KEY) ?? "null")
    return typeof value?.itemId === "string" &&
      typeof value.startedAt === "number" &&
      typeof value.minutes === "number"
      ? value
      : null
  } catch {
    return null
  }
}

function preferredMinutes() {
  const stored = Number(readStorage(DURATION_KEY))
  return focusDurations.find((d) => d === stored) ?? FOCUS_DEFAULT_MINUTES
}

export function useFocusSession() {
  const [session, setSession] = useState<FocusSession | null>(null)
  const [now, setNow] = useState(0)

  function store(next: FocusSession | null) {
    writeStorage(SESSION_KEY, next ? JSON.stringify(next) : null)
    setNow(Date.now())
    setSession(next)
  }

  useEffect(() => {
    setNow(Date.now())
    setSession(readSession())
  }, [])

  useEffect(() => {
    if (!session) return
    const tick = () => setNow(Date.now())
    const interval = window.setInterval(tick, 1000)
    document.addEventListener("visibilitychange", tick)
    return () => {
      window.clearInterval(interval)
      document.removeEventListener("visibilitychange", tick)
    }
  }, [session])

  const endsAt = session ? session.startedAt + session.minutes * 60_000 : 0
  const finished = session !== null && now >= endsAt
  const elapsedMinutes = session
    ? Math.min(
        FOCUS_MAXIMUM_MINUTES,
        Math.floor((Math.min(now, endsAt) - session.startedAt) / 60_000)
      )
    : 0

  useEffect(() => {
    if (!finished || !session || session.notified) return
    navigator.vibrate?.([200, 100, 200])
    store({ ...session, notified: true })
  }, [finished, session])

  return {
    session,
    finished,
    elapsedMinutes: Math.max(0, elapsedMinutes),
    remainingMs: session ? Math.max(0, endsAt - now) : 0,
    start(item: { id: string; title: string }, localDate: string) {
      store({
        itemId: item.id,
        title: item.title,
        localDate,
        startedAt: Date.now(),
        minutes: preferredMinutes(),
      })
    },
    setMinutes(minutes: number) {
      if (!session) return
      writeStorage(DURATION_KEY, String(minutes))
      store({ ...session, minutes, notified: false })
    },
    clear() {
      store(null)
    },
  }
}

export type FocusTimer = ReturnType<typeof useFocusSession>
