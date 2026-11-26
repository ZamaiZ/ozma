"use client"

import * as React from "react"
import { useReducedMotion } from "motion/react"
import * as m from "motion/react-m"
import type { Variants } from "motion/react"
import { motionTokens } from "@/components/motion/tokens"

type RevealTag = "div" | "li" | "article" | "section"
type RevealMode = "sequence" | "viewport"

type RevealSequence = {
  index: number
  mode: RevealMode
  staggerMs: number
  maxSlots: number
}

const RevealSequenceContext = React.createContext<RevealSequence | null>(null)

const revealElements = {
  div: m.div,
  li: m.li,
  article: m.article,
  section: m.section,
}

export function RevealGroup({
  children,
  mode = "sequence",
  staggerMs = motionTokens.staggerMs,
  maxSlots = motionTokens.maxStaggerSlots,
}: {
  children: React.ReactNode
  mode?: RevealMode
  staggerMs?: number
  maxSlots?: number
}) {
  const items = React.Children.toArray(children)
  const safeMaxSlots = Math.max(1, Math.floor(maxSlots))

  return (
    <>
      {items.map((child, index) => (
        <RevealSequenceContext.Provider
          key={React.isValidElement(child) ? (child.key ?? index) : index}
          value={{ index, mode, staggerMs, maxSlots: safeMaxSlots }}
        >
          {child}
        </RevealSequenceContext.Provider>
      ))}
    </>
  )
}

export function RevealItem({
  children,
  as = "div",
  className,
  delayMs,
  ariaHidden,
  revealImmediately = false,
}: {
  children: React.ReactNode
  as?: RevealTag
  className?: string
  delayMs?: number
  ariaHidden?: boolean
  revealImmediately?: boolean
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
  const duration = reduceMotion
    ? motionTokens.reducedDuration
    : motionTokens.duration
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
  const Element = revealElements[as]

  return (
    <Element
      className={className}
      aria-hidden={ariaHidden}
      variants={variants}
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
