"use client"

import { useEffect, useState } from "react"

import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"

import { focusOutcomes, type FocusOutcome } from "../../application/contracts"
import { focusDurations, FOCUS_MINIMUM_MINUTES } from "../../application/focus"
import { outcomeLabels } from "../labels"
import styles from "./focus-bar.module.css"
import type { FocusTimer } from "./use-focus-session"

function clock(ms: number) {
  const seconds = Math.ceil(ms / 1000)
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`
}

export function FocusBar({
  timer,
  onSave,
}: {
  timer: FocusTimer
  /** Devolve `false` quando não salvou, para o bloco não se perder. */
  onSave: (minutes: number, outcome: FocusOutcome) => Promise<boolean>
}) {
  const [asking, setAsking] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [saving, setSaving] = useState(false)
  const { session, finished, elapsedMinutes, remainingMs } = timer

  // Toasts e o rodapé da página sobem enquanto a barra existe.
  useEffect(() => {
    const root = document.documentElement
    root.style.setProperty("--focus-bar-clearance", "72px")
    return () => {
      root.style.removeProperty("--focus-bar-clearance")
    }
  }, [])

  useEffect(() => {
    if (finished) setAsking(true)
  }, [finished])

  if (!session) return null

  function stop() {
    if (elapsedMinutes < FOCUS_MINIMUM_MINUTES) setConfirming(true)
    else setAsking(true)
  }

  async function choose(outcome: FocusOutcome) {
    setSaving(true)
    const saved = await onSave(elapsedMinutes, outcome)
    setSaving(false)
    if (!saved) return
    setAsking(false)
    timer.clear()
  }

  function discard() {
    setAsking(false)
    setConfirming(false)
    timer.clear()
  }

  return (
    <>
      <section className={styles.bar} aria-label="Bloco de foco em andamento">
        <p className={styles.live} aria-live="polite">
          {finished ? "Bloco de foco terminado." : ""}
        </p>
        {confirming ? (
          <>
            <p className={styles.notice}>
              Menos de {FOCUS_MINIMUM_MINUTES} min não marca.
            </p>
            <Button variant="ghost" onClick={() => setConfirming(false)}>
              Continuar
            </Button>
            <Button variant="outline" onClick={discard}>
              Encerrar
            </Button>
          </>
        ) : finished ? (
          <>
            <p className={styles.notice}>{elapsedMinutes} min feitos.</p>
            <Button onClick={() => setAsking(true)}>O que saiu daqui?</Button>
          </>
        ) : (
          <>
            <div className={styles.time}>
              <span>Foco</span>
              <strong role="timer">{clock(remainingMs)}</strong>
            </div>
            <div
              className={styles.durations}
              role="group"
              aria-label="Duração em minutos"
            >
              {focusDurations.map((minutes) => (
                <button
                  key={minutes}
                  type="button"
                  aria-pressed={session.minutes === minutes}
                  aria-label={`${minutes} minutos`}
                  disabled={minutes <= elapsedMinutes}
                  onClick={() => timer.setMinutes(minutes)}
                >
                  {minutes}
                </button>
              ))}
            </div>
            <Button variant="outline" onClick={stop}>
              Encerrar
            </Button>
          </>
        )}
      </section>
      <Sheet open={asking} onOpenChange={setAsking}>
        <SheetContent style={{ height: "auto", maxHeight: "85dvh" }}>
          <SheetHeader>
            <SheetTitle>O que saiu daqui?</SheetTitle>
            <SheetDescription>
              {session.title} · {elapsedMinutes} min
            </SheetDescription>
          </SheetHeader>
          <div className={styles.outcomes}>
            {focusOutcomes.map((outcome) => (
              <Button
                key={outcome}
                variant="outline"
                disabled={saving}
                onClick={() => choose(outcome)}
              >
                {outcomeLabels[outcome]}
              </Button>
            ))}
            <Button variant="ghost" disabled={saving} onClick={discard}>
              Descartar este bloco
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </>
  )
}
