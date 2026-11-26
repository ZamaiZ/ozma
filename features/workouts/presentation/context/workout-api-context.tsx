"use client"

import { createContext, useContext, type ReactNode } from "react"
import type { WorkoutApi } from "../../application/ports/workout-api"

const WorkoutApiContext = createContext<WorkoutApi | null>(null)

export function WorkoutApiProvider({
  api,
  children,
}: {
  api: WorkoutApi
  children: ReactNode
}) {
  return (
    <WorkoutApiContext.Provider value={api}>
      {children}
    </WorkoutApiContext.Provider>
  )
}

export function useWorkoutApi() {
  const api = useContext(WorkoutApiContext)
  if (!api) throw new Error("WorkoutApiProvider is required for workout screens.")
  return api
}
