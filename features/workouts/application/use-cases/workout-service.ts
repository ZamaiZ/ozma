import type { WorkoutDraft } from "../contracts/workout"
import type { WorkoutCatalogReader } from "../ports/workout-catalog"
import type { WorkoutRepository } from "../ports/workout-repository"

export function createWorkoutService(
  repository: WorkoutRepository,
  catalog: WorkoutCatalogReader
) {
  return {
    list: () => repository.list(),
    get: (id: string) => repository.get(id),
    save: (draft: WorkoutDraft) => repository.save(draft),
    delete: (id: string) => repository.delete(id),
    listActiveExercises: () => catalog.listActive(),
    mediaUrl: (id: string, poster: boolean) => catalog.mediaUrl(id, poster),
  }
}
