import type {
  WorkoutDetail,
  WorkoutExerciseDetail,
  WorkoutLibraryItem,
  WorkoutPrescriptionSet,
  WorkoutSetKind,
} from "../../application/contracts/workout"
import type { WorkoutExecution, WorkoutExecutionSet } from "../../application/contracts/execution"

type LegacyBlockRange = { startPosition: number; setCount: number }
type ExerciseWithLegacyMap = WorkoutExerciseDetail & {
  legacyBlockRanges?: LegacyBlockRange[]
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? value as Record<string, unknown> : {}
}

function setKind(value: unknown): WorkoutSetKind {
  if (value === "warmup" || value === "recognition" || value === "working") return value
  return value === "execution" ? "recognition" : "working"
}

function executionKind(value: unknown): "warmup" | "recognition" | "working" | "free" {
  return value === "free" ? "free" : setKind(value)
}

function normalizePrescription(value: unknown): WorkoutPrescriptionSet {
  const item = record(value)
  const rir = item.rirTarget
  return {
    kind: setKind(item.kind),
    repsMin: Number(item.repsMin) || 1,
    repsMax: Number(item.repsMax) || Number(item.repsMin) || 1,
    rirTarget: rir === 0 || rir === 1 || rir === 2 ? rir : null,
  }
}

function normalizeExercise(value: unknown): WorkoutExerciseDetail {
  const exercise = record(value)
  const { blocks, ...exerciseFields } = exercise
  const legacyBlocks = Array.isArray(blocks) ? blocks : null
  const ranges: LegacyBlockRange[] = []
  const sets = Array.isArray(exercise.sets)
    ? exercise.sets.map(normalizePrescription)
    : (legacyBlocks ?? []).flatMap((blockValue) => {
        const block = record(blockValue)
        const setCount = Math.max(0, Math.min(2000, Number(block.setCount) || 0))
        if (setCount === 0) return []
        ranges.push({ startPosition: ranges.reduce((sum, range) => sum + range.setCount, 1), setCount })
        return Array.from({ length: setCount }, () => normalizePrescription(block))
      })

  const media = record(exercise.exercise).media
  const mediaFields = record(media)
  const mediaKind = mediaFields.kind === "image" || mediaFields.kind === "gif"
    ? mediaFields.kind
    : "video"
  const mediaMimeType = typeof mediaFields.mimeType === "string"
    ? mediaFields.mimeType
    : mediaKind === "gif" ? "image/gif" : "video/webm"
  const normalized = {
    ...exerciseFields,
    exercise: {
      ...record(exercise.exercise),
      media: media && typeof media === "object" ? {
        ...mediaFields,
        mimeType: mediaMimeType,
        thumbnailMimeType: Object.hasOwn(mediaFields, "thumbnailMimeType")
          ? mediaFields.thumbnailMimeType
          : mediaFields.hasThumbnail ? "video/webm" : null,
      } : null,
    },
    sets,
  } as unknown as WorkoutExerciseDetail

  if (!Array.isArray(exercise.sets) && legacyBlocks && ranges.length)
    (normalized as ExerciseWithLegacyMap).legacyBlockRanges = ranges
  return normalized
}

export function normalizeWorkoutDetail(value: unknown): WorkoutDetail {
  const detail = record(value)
  return {
    ...detail,
    exercises: Array.isArray(detail.exercises) ? detail.exercises.map(normalizeExercise) : [],
  } as unknown as WorkoutDetail
}

export function normalizeWorkoutLibrary(value: unknown): WorkoutLibraryItem[] {
  if (!Array.isArray(value)) return []
  return value.map((entry) => {
    const item = record(entry)
    const { blockCount, ...fields } = item
    return {
      ...fields,
      setCount: Number(item.setCount ?? blockCount) || 0,
    } as WorkoutLibraryItem
  })
}

export function legacyPrescriptionPosition(
  exercise: WorkoutExerciseDetail,
  blockPosition: number,
  ordinal: number
) {
  const ranges = (exercise as ExerciseWithLegacyMap).legacyBlockRanges
  const range = ranges?.[blockPosition - 1]
  if (range) return range.startPosition + Math.min(Math.max(ordinal, 1), range.setCount) - 1
  return Math.min(blockPosition, exercise.sets.length) || null
}

export function legacyPrescriptionOrdinal(
  exercise: WorkoutExerciseDetail,
  blockPosition: number,
  sets: WorkoutExecutionSet[]
) {
  const range = (exercise as ExerciseWithLegacyMap).legacyBlockRanges?.[blockPosition - 1]
  return sets.filter((set) => {
    const position = set.prescriptionSetPosition
    if (set.exerciseId !== exercise.exerciseId || position === null) return false
    return range
      ? position >= range.startPosition && position < range.startPosition + range.setCount
      : position === blockPosition
  }).length + 1
}

export function normalizeWorkoutExecution(value: unknown): WorkoutExecution {
  const execution = record(value)
  const plan = normalizeWorkoutDetail(execution.plan)
  const legacyBlocksByExercise = new Map(
    plan.exercises.map((exercise) => [exercise.exerciseId, exercise as ExerciseWithLegacyMap])
  )
  const ordinalByExercise = new Map<string, number>()
  const sets = (Array.isArray(execution.sets) ? execution.sets : []).map((setValue) => {
    const set = record(setValue)
    const rawPosition = set.prescriptionSetPosition ?? set.blockPosition ?? null
    const oldBlockPosition = Number(set.blockPosition)
    const exercise = legacyBlocksByExercise.get(String(set.exerciseId))
    const prescriptionSetPosition = set.prescriptionSetPosition !== undefined
      ? rawPosition as number | null
      : rawPosition === null || !exercise
        ? null
        : legacyPrescriptionPosition(exercise, oldBlockPosition, Number(set.ordinal) || 1)
    const fields = { ...set }
    delete fields.blockPosition
    delete fields.blockKind
    const exerciseId = String(set.exerciseId)
    const ordinal = (ordinalByExercise.get(exerciseId) ?? 0) + 1
    ordinalByExercise.set(exerciseId, ordinal)
    return {
      ...fields,
      ordinal,
      prescriptionSetPosition,
      kind: executionKind(set.kind ?? set.blockKind),
    } as unknown as WorkoutExecutionSet
  })
  return { ...execution, plan, sets } as unknown as WorkoutExecution
}
