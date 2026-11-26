"use client"

import type { ReactNode } from "react"
import { workoutClient } from "@/features/workouts/infrastructure/http/workout-client"
import { WorkoutApiProvider } from "@/features/workouts/presentation/context/workout-api-context"

export function WorkoutClientComposition({ children }: { children: ReactNode }) {
  return (
    <WorkoutApiProvider api={workoutClient}>{children}</WorkoutApiProvider>
  )
}
