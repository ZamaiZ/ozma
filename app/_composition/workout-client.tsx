"use client"

import { useMemo } from "react"
import type { ReactNode } from "react"
import { createWorkoutClient } from "@/features/workouts/infrastructure/http/workout-client"
import { createWorkoutExecutionClient } from "@/features/workouts/infrastructure/http/execution-client"
import { WorkoutApiProvider } from "@/features/workouts/presentation/context/workout-api-context"
import { WorkoutExecutionApiProvider } from "@/features/workouts/presentation/context/execution-api-context"
import { WorkoutRealtimeProvider } from "@/features/workouts/infrastructure/realtime/workout-realtime-provider"
import { WorkoutRuntime } from "@/features/workouts/presentation/components/workout-runtime"
import { WorkoutOwnerProvider } from "@/features/workouts/presentation/context/workout-owner-context"

export function WorkoutClientComposition({
  ownerId,
  supabaseUrl,
  publishableKey,
  children,
}: {
  ownerId: string
  supabaseUrl: string
  publishableKey: string
  children: ReactNode
}) {
  const workoutApi = useMemo(() => createWorkoutClient(ownerId), [ownerId])
  const executionApi = useMemo(() => createWorkoutExecutionClient(ownerId), [ownerId])

  return (
    <WorkoutRealtimeProvider
      ownerId={ownerId}
      supabaseUrl={supabaseUrl}
      publishableKey={publishableKey}
    >
      <WorkoutOwnerProvider ownerId={ownerId}>
        <WorkoutApiProvider api={workoutApi}>
          <WorkoutExecutionApiProvider api={executionApi}>
            <WorkoutRuntime />
            {children}
          </WorkoutExecutionApiProvider>
        </WorkoutApiProvider>
      </WorkoutOwnerProvider>
    </WorkoutRealtimeProvider>
  )
}
