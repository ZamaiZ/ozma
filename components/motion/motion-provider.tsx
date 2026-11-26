"use client"

import type { ReactNode } from "react"

import { domMax, LazyMotion, MotionConfig } from "motion/react"
import { motionTokens } from "@/components/motion/tokens"

const defaultTransition = {
  duration: motionTokens.duration,
  ease: motionTokens.ease,
}

export function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <LazyMotion features={domMax} strict>
      <MotionConfig reducedMotion="user" transition={defaultTransition}>
        {children}
      </MotionConfig>
    </LazyMotion>
  )
}
