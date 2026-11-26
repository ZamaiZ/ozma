"use client"

import { useEffect, useRef, useState } from "react"
import { useTheme } from "next-themes"
import { useReducedMotion } from "motion/react"
import * as m from "motion/react-m"
import { LuMoon, LuSun } from "react-icons/lu"

import { cn } from "cn"
import {
  getThemeTransitionAnchor,
  transitionTheme,
  type ThemeTransitionAnchor,
} from "@/components/theme/theme-transition"
import { Switch } from "@/components/ui/switch"
import styles from "./theme-selector.module.css"

export function ThemeSelector({ compact = false }: { compact?: boolean }) {
  const { resolvedTheme, setTheme } = useTheme()
  const reduceMotion = useReducedMotion() ?? false
  const [mounted, setMounted] = useState(false)
  const [ready, setReady] = useState(false)
  const anchor = useRef<ThemeTransitionAnchor | undefined>(undefined)
  const isDark = mounted && resolvedTheme === "dark"
  const CurrentIcon = isDark ? LuMoon : LuSun

  useEffect(() => {
    setMounted(true)
    const frame = window.requestAnimationFrame(() => setReady(true))
    return () => window.cancelAnimationFrame(frame)
  }, [])

  return (
    <Switch
      manualThumbPosition
      checked={isDark}
      disabled={!ready}
      aria-label="Alternar entre tema claro e escuro"
      title={isDark ? "Ativar tema claro" : "Ativar tema escuro"}
      data-theme={isDark ? "dark" : "light"}
      data-ready={ready}
      data-theme-selector=""
      className={cn(styles.switch, compact && styles.compact)}
      onPointerDown={(event) => {
        anchor.current = {
          x: event.clientX,
          y: event.clientY,
        }
      }}
      onKeyDown={(event) => {
        if (event.key !== " " && event.key !== "Enter") return
        anchor.current = getThemeTransitionAnchor(event.currentTarget)
      }}
      onCheckedChange={(checked) => {
        const transitionAnchor = anchor.current
        anchor.current = undefined
        transitionTheme(setTheme, checked ? "dark" : "light", transitionAnchor)
      }}
    >
      <span className="theme-switch__track-icons" aria-hidden="true">
        <LuSun className="theme-switch__track-icon theme-switch__track-icon--sun" />
        <LuMoon className="theme-switch__track-icon theme-switch__track-icon--moon" />
      </span>
      <m.span
        key={isDark ? "dark" : "light"}
        className="theme-switch__thumb-icon"
        aria-hidden="true"
        initial={
          reduceMotion || !ready
            ? false
            : { opacity: 0, scale: 0.78, rotate: isDark ? -24 : 24 }
        }
        animate={{ opacity: 1, scale: 1, rotate: 0 }}
        transition={{ type: "spring", duration: 0.48, bounce: 0.1 }}
      >
        <CurrentIcon />
      </m.span>
    </Switch>
  )
}
