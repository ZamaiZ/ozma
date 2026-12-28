"use client"

import * as React from "react"
import { AnimatePresence, useReducedMotion } from "motion/react"
import * as m from "motion/react-m"
import type { Variants } from "motion/react"
import { motionTokens } from "@/components/motion/tokens"

type RevealTag = "div" | "li" | "article" | "section" | "header"
type RevealMode = "sequence" | "viewport"

type RevealSequence = {
  index: number
  mode: RevealMode
  staggerMs: number
  durationMs?: number
  maxSlots: number
}

const RevealSequenceContext = React.createContext<RevealSequence | null>(null)

const revealElements = {
  div: m.div,
  li: m.li,
  article: m.article,
  section: m.section,
  header: m.header,
}

export function RevealGroup({
  children,
  mode = "sequence",
  staggerMs = motionTokens.staggerMs,
  durationMs,
  maxSlots = motionTokens.maxStaggerSlots,
  animatePresence = false,
}: {
  children: React.ReactNode
  mode?: RevealMode
  staggerMs?: number
  durationMs?: number
  maxSlots?: number
  animatePresence?: boolean
}) {
  const items = React.Children.toArray(children)
  const safeMaxSlots = Math.max(1, Math.floor(maxSlots))
  const sequencedItems = items.map((child, index) => (
    <RevealSequenceContext.Provider
      key={React.isValidElement(child) ? (child.key ?? index) : index}
      value={{ index, mode, staggerMs, durationMs, maxSlots: safeMaxSlots }}
    >
      {child}
    </RevealSequenceContext.Provider>
  ))

  return animatePresence ? (
    <AnimatePresence>{sequencedItems}</AnimatePresence>
  ) : (
    <>{sequencedItems}</>
  )
}

export function RevealItem({
  children,
  as = "div",
  className,
  delayMs,
  ariaHidden,
  ariaLabel,
  ariaLabelledBy,
  role,
  revealImmediately = false,
  animateExit = false,
  layout = false,
}: {
  children: React.ReactNode
  as?: RevealTag
  className?: string
  delayMs?: number
  ariaHidden?: boolean
  ariaLabel?: string
  ariaLabelledBy?: string
  role?: React.AriaRole
  revealImmediately?: boolean
  animateExit?: boolean
  layout?: boolean | "position"
}) {
  const sequence = React.useContext(RevealSequenceContext)
  const reduceMotion = useReducedMotion() ?? false
  const [hasKeyboardFocus, setHasKeyboardFocus] = React.useState(false)
  const sequenceSlot = sequence
    ? sequence.mode === "viewport"
      ? sequence.index % sequence.maxSlots
      : Math.min(sequence.index, sequence.maxSlots - 1)
    : 0
  const resolvedDelayMs = reduceMotion
    ? 0
    : (delayMs ?? sequenceSlot * (sequence?.staggerMs ?? 0))
  const baseDuration = sequence?.durationMs
    ? sequence.durationMs / 1000
    : motionTokens.duration
  const duration = reduceMotion
    ? Math.min(motionTokens.reducedDuration, baseDuration)
    : baseDuration
  const variants: Variants = {
    hidden: reduceMotion
      ? { opacity: 0 }
      : { opacity: 0, y: motionTokens.offsetY },
    visible: {
      opacity: 1,
      ...(reduceMotion ? {} : { y: 0 }),
      transition: {
        duration,
        delay: resolvedDelayMs / 1000,
        ease: motionTokens.ease,
      },
    },
  }
  const exit = animateExit
    ? {
        opacity: 0,
        ...(reduceMotion ? {} : { y: motionTokens.interactionOffsetY }),
        transition: {
          duration: reduceMotion
            ? motionTokens.reducedDuration
            : motionTokens.interactionDuration,
          ease: motionTokens.exitEase,
        },
      }
    : undefined
  const Element = revealElements[as]

  return (
    <Element
      className={className}
      aria-hidden={ariaHidden}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      role={role}
      variants={variants}
      exit={exit}
      layout={layout}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: motionTokens.viewportAmount }}
      animate={
        hasKeyboardFocus || revealImmediately
          ? { opacity: 1, y: 0, transition: { duration: 0 } }
          : undefined
      }
      onFocusCapture={() => setHasKeyboardFocus(true)}
    >
      {children}
    </Element>
  )
}
