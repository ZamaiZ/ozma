import type { WorkoutDetail } from "./workout"

export type WorkoutExecutionSet = {
  id: string
  exerciseId: string
  exerciseName: string
  exercisePosition: number
  blockPosition: number | null
  blockKind: "warmup" | "execution" | "working" | "free"
  ordinal: number
  prescribedRepsMin: number | null
  prescribedRepsMax: number | null
  repetitions: number | null
  loadKg: number | null
  startedAt: string
  completedAt: string | null
  restDurationSeconds: number
  restStartedAt: string | null
  restEndsAt: string | null
  restEndedAt: string | null
  actualRestSeconds: number
}

export type WorkoutExecution = {
  id: string
  planId: string | null
  planRevision: number
  plan: WorkoutDetail
  status: "active" | "completed"
  currentExerciseId: string
  activeSetId: string | null
  restEndsAt: string | null
  startedAt: string
  endedAt: string | null
  revision: number
  sets: WorkoutExecutionSet[]
}

type Operation = { operationId: string; sessionId: string }

export type WorkoutExecutionCommand =
  | (Operation & { type: "start"; planId: string; planRevision: number })
  | (Operation & { type: "select_exercise"; expectedRevision: number; exerciseId: string })
  | (Operation & { type: "start_set"; expectedRevision: number; setId: string; blockPosition: number | null })
  | (Operation & { type: "complete_set"; expectedRevision: number; setId: string; repetitions: number; loadKg: number | null; restSeconds: number })
  | (Operation & { type: "edit_set"; expectedRevision: number; setId: string; repetitions: number; loadKg: number | null })
  | (Operation & { type: "acknowledge_rest"; expectedRevision: number; restEndsAt?: string })
  | (Operation & { type: "finish"; expectedRevision: number })

export type WorkoutExecutionDraftCommand =
  | { type: "select_exercise"; exerciseId: string }
  | { type: "start_set"; blockPosition: number | null }
  | { type: "complete_set"; setId: string; repetitions: number; loadKg: number | null; restSeconds: number }
  | { type: "edit_set"; setId: string; repetitions: number; loadKg: number | null }
  | { type: "acknowledge_rest" }
  | { type: "finish" }

export type WorkoutExecutionSyncState = {
  pendingCount: number
  error: string | null
}
