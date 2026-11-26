import type { WorkoutCatalog } from "../contracts/workout"

export interface WorkoutCatalogReader {
  listActive(): Promise<WorkoutCatalog>
  mediaUrl(id: string, poster: boolean): Promise<string>
}
