"use client"

import { createContext, useContext, type ReactNode } from "react"
import type { WorkoutExecutionApi } from "../../application/ports/execution-api"

const WorkoutExecutionApiContext = createContext<WorkoutExecutionApi | null>(null)

export function WorkoutExecutionApiProvider({
  api,
  children,
}: {
  api: WorkoutExecutionApi
  children: ReactNode
}) {
  return (
    <WorkoutExecutionApiContext.Provider value={api}>
      {children}
    </WorkoutExecutionApiContext.Provider>
  )
}

export function useWorkoutExecutionApi() {
  const api = useContext(WorkoutExecutionApiContext)
  if (!api) throw new Error("WorkoutExecutionApiProvider is required for training screens.")
  return api
}
