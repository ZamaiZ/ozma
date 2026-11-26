export const motionTokens = {
  duration: 0.45,
  reducedDuration: 0.25,
  interactionDuration: 0.25,
  exitEase: [0.4, 0, 1, 1] as const,
  interactionSpring: {
    type: "spring",
    stiffness: 420,
    damping: 34,
    mass: 0.8,
  } as const,
  interactionOffsetY: 6,
  ease: [0.22, 1, 0.36, 1] as const,
  offsetY: 15,
  staggerMs: 90,
  maxStaggerSlots: 4,
  viewportAmount: 0.12,
} as const
