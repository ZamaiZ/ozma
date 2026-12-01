import type { WorkoutDetail } from "../contracts/workout"
import type {
  WorkoutExecution,
  WorkoutExecutionDiscardState,
  WorkoutExecutionDraftCommand,
  WorkoutExecutionSyncState,
} from "../contracts/execution"

export interface WorkoutExecutionApi {
  list(): Promise<WorkoutExecution[]>
  get(sessionId: string): Promise<WorkoutExecution>
  start(plan: WorkoutDetail): Promise<WorkoutExecution>
  command(sessionId: string, command: WorkoutExecutionDraftCommand): Promise<WorkoutExecution>
  discard(sessionId: string): Promise<WorkoutExecutionDiscardState>
  sync(): Promise<WorkoutExecutionSyncState>
}
