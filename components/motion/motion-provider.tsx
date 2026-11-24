"use client"

import type { ReactNode } from "react"

import { domAnimation, LazyMotion, MotionConfig } from "motion/react"
import { motionTokens } from "@/components/motion/tokens"

const defaultTransition = {
  duration: motionTokens.duration,
  ease: motionTokens.ease,
}

export function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user" transition={defaultTransition}>
        {children}
      </MotionConfig>
    </LazyMotion>
  )
}
