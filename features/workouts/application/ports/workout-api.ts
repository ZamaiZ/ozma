import type {
  WorkoutCatalog,
  WorkoutDetail,
  WorkoutDraft,
  WorkoutLibraryItem,
} from "../contracts/workout"

export interface WorkoutApi {
  list(): Promise<WorkoutLibraryItem[]>
  get(id: string): Promise<WorkoutDetail>
  catalog(): Promise<WorkoutCatalog>
  save(draft: WorkoutDraft): Promise<{ id: string }>
  delete(id: string): Promise<{ deleted: true }>
  mediaUrl(id: string, poster?: boolean): string
}
