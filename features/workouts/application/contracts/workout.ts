export const workoutSetKinds = ["warmup", "recognition", "working"] as const

export type WorkoutSetKind = (typeof workoutSetKinds)[number]

export type WorkoutMedia = {
  id: string
  kind: "image" | "gif" | "video"
  mimeType: string
  thumbnailMimeType: string | null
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

export type WorkoutPrescriptionSet = {
  kind: WorkoutSetKind
  repsMin: number
  repsMax: number
  rirTarget?: 0 | 1 | 2 | null
}

export type WorkoutExerciseDraft = {
  exerciseId: string
  sets: WorkoutPrescriptionSet[]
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
  setCount: number
}

export type WorkoutExerciseDetail = {
  exerciseId: string
  position: number
  exercise: WorkoutExerciseSummary
  sets: WorkoutPrescriptionSet[]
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
