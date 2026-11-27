"use client"

import { createContext, useContext, type ReactNode } from "react"

const WorkoutOwnerContext = createContext<string | null>(null)

export function WorkoutOwnerProvider({ ownerId, children }: { ownerId: string; children: ReactNode }) {
  return <WorkoutOwnerContext.Provider value={ownerId}>{children}</WorkoutOwnerContext.Provider>
}

export function useWorkoutOwner() {
  const ownerId = useContext(WorkoutOwnerContext)
  if (!ownerId) throw new Error("WorkoutOwnerProvider is required for training screens.")
  return ownerId
}
