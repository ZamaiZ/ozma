import type { WorkoutExecution, WorkoutExecutionCommand } from "../contracts/execution"

export interface WorkoutExecutionRepository {
  list(): Promise<WorkoutExecution[]>
  get(sessionId: string): Promise<WorkoutExecution>
  command(command: WorkoutExecutionCommand): Promise<WorkoutExecution>
  subscribePush(subscription: { endpoint: string; p256dh: string; auth: string }): Promise<void>
  unsubscribePush(endpoint: string): Promise<void>
}
