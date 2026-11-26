import type {
  WorkoutDetail,
  WorkoutDraft,
  WorkoutLibraryItem,
} from "../contracts/workout"

export interface WorkoutRepository {
  list(): Promise<WorkoutLibraryItem[]>
  get(id: string): Promise<WorkoutDetail>
  save(draft: WorkoutDraft): Promise<{ id: string }>
  delete(id: string): Promise<void>
}
