export const workoutBlockKinds = ["warmup", "execution", "working"] as const

export type WorkoutBlockKind = (typeof workoutBlockKinds)[number]

export type WorkoutMedia = {
  id: string
  kind: "image" | "gif" | "video"
  mimeType: string
  hasThumbnail: boolean
}

export type WorkoutExerciseSummary = {
  id: string
  name: string
  muscleGroupId: string
  muscleGroupName: string
  isActive: boolean
  media: WorkoutMedia | null
}

export type WorkoutPrescriptionBlock = {
  kind: WorkoutBlockKind
  setCount: number
  repsMin: number
  repsMax: number
  rirTarget?: 0 | 1 | 2 | null
}

export type WorkoutExerciseDraft = {
  exerciseId: string
  blocks: WorkoutPrescriptionBlock[]
}

export type WorkoutDraft = {
  id?: string
  revision?: number
  name: string
  exercises: WorkoutExerciseDraft[]
}

export type WorkoutLibraryItem = {
  id: string
  revision: number
  name: string
  createdAt: string
  updatedAt: string
  exerciseCount: number
  blockCount: number
}

export type WorkoutExerciseDetail = {
  exerciseId: string
  position: number
  exercise: WorkoutExerciseSummary
  blocks: WorkoutPrescriptionBlock[]
}

export type WorkoutDetail = {
  id: string
  revision: number
  name: string
  createdAt: string
  updatedAt: string
  exercises: WorkoutExerciseDetail[]
}

export type WorkoutCatalogGroup = { id: string; name: string }

export type WorkoutCatalogExercise = Omit<WorkoutExerciseSummary, "isActive">

export type WorkoutCatalog = {
  groups: WorkoutCatalogGroup[]
  exercises: WorkoutCatalogExercise[]
}
