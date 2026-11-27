import type { WorkoutExecutionCommand } from "../contracts/execution"
import type { WorkoutExecutionRepository } from "../ports/execution-repository"

export function createWorkoutExecutionService(repository: WorkoutExecutionRepository) {
  return {
    list: () => repository.list(),
    get: (sessionId: string) => repository.get(sessionId),
    command: (command: WorkoutExecutionCommand) => repository.command(command),
    subscribePush: (subscription: { endpoint: string; p256dh: string; auth: string }) => repository.subscribePush(subscription),
    unsubscribePush: (endpoint: string) => repository.unsubscribePush(endpoint),
  }
}
