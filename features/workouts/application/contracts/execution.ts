import type { WorkoutDetail } from "./workout"

export type WorkoutExecutionSet = {
  id: string
  exerciseId: string
  exerciseName: string
  exercisePosition: number
  prescriptionSetPosition: number | null
  kind: "warmup" | "recognition" | "working" | "free"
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

export type WorkoutExecutionDiscardResult = {
  type: "discarded"
  sessionId: string
}

export type WorkoutExecutionCommand =
  | (Operation & { type: "start"; planId: string; planRevision: number; startedAt?: string })
  | (Operation & { type: "select_exercise"; expectedRevision: number; exerciseId: string })
  | (Operation & { type: "start_set"; expectedRevision: number; setId: string; prescriptionSetPosition: number | null; blockPosition?: never })
  | (Operation & { type: "start_set"; expectedRevision: number; setId: string; blockPosition: number | null; prescriptionSetPosition?: never })
  | (Operation & { type: "complete_set"; expectedRevision: number; setId: string; repetitions: number; loadKg: number | null; restSeconds: number })
  | (Operation & { type: "edit_set"; expectedRevision: number; setId: string; repetitions: number; loadKg: number | null })
  | (Operation & { type: "acknowledge_rest"; expectedRevision: number; restEndsAt?: string })
  | (Operation & { type: "finish"; expectedRevision: number })
  | (Operation & { type: "discard" })

export type WorkoutExecutionMutationCommand = Exclude<WorkoutExecutionCommand, { type: "discard" }>

export type WorkoutExecutionDraftCommand =
  | { type: "select_exercise"; exerciseId: string }
  | { type: "start_set"; prescriptionSetPosition: number | null }
  | { type: "complete_set"; setId: string; repetitions: number; loadKg: number | null; restSeconds: number }
  | { type: "edit_set"; setId: string; repetitions: number; loadKg: number | null }
  | { type: "acknowledge_rest" }
  | { type: "finish" }

export type WorkoutExecutionSyncState = {
  pendingCount: number
  error: string | null
  errorCode?: string | null
}

export type WorkoutExecutionDiscardState = {
  pendingSync: boolean
}
