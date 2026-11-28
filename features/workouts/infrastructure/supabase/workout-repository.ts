import "server-only"

import type { SupabaseClient } from "@supabase/supabase-js"
import { catalogMediaBucket } from "@/infrastructure/storage/buckets"
import { WorkoutError } from "../../application/errors"
import type {
  WorkoutCatalog,
  WorkoutDetail,
  WorkoutDraft,
  WorkoutLibraryItem,
} from "../../application/contracts/workout"
import type { WorkoutCatalogReader } from "../../application/ports/workout-catalog"
import type { WorkoutRepository } from "../../application/ports/workout-repository"

const sqlStatePattern = /^[0-9A-Z]{5}$/

const unavailable = (diagnosticCode?: string) =>
  new WorkoutError(
    "Treinos indisponíveis no momento. Tente novamente.",
    "unavailable",
    [],
    diagnosticCode
  )

function workoutUnavailableAt(
  stage: string,
  error?: { code?: string }
): WorkoutError {
  const diagnosticCode =
    error?.code && sqlStatePattern.test(error.code) ? error.code : undefined
  console.error("[workout]", { stage, diagnosticCode })
  return unavailable(diagnosticCode)
}

function workoutFailure(
  error: {
    code?: string
    message?: string
    details?: string | null
  },
  stage: string
): WorkoutError {
  if (error.code === "42501")
    return new WorkoutError("Entre novamente para continuar.", "unauthenticated")
  if (error.code === "P0002")
    return new WorkoutError("Registro não encontrado.", "not_found")
  if (error.code === "23503")
    return new WorkoutError("Este exercício está em uso.", "in_use")
  if (error.code === "23505")
    return new WorkoutError("Um exercício não pode aparecer duas vezes no mesmo treino.", "validation")
  if (error.code === "P0001" && error.details) {
    try {
      const detail = JSON.parse(error.details) as {
        code?: string
        field?: string | null
      }
      const code = detail.code ?? "validation"
      return new WorkoutError(
        error.message ?? "Confira os dados do treino.",
        code,
        detail.field
          ? [{ field: detail.field, message: error.message ?? "Valor inválido." }]
          : []
      )
    } catch {
      return workoutUnavailableAt(stage, error)
    }
  }
  return workoutUnavailableAt(stage, error)
}

export function createSupabaseWorkoutRepository(
  database: SupabaseClient
): WorkoutRepository & WorkoutCatalogReader {
  return {
    async list() {
      const { data, error } = await database.rpc("workout_library_read")
      if (error) throw workoutFailure(error, "workout_library_read")
      return (data ?? []) as WorkoutLibraryItem[]
    },

    async get(id) {
      const { data, error } = await database.rpc("workout_detail_read", {
        p_workout_id: id,
      })
      if (error) throw workoutFailure(error, "workout_detail_read")
      if (!data) throw new WorkoutError("Treino não encontrado.", "not_found")
      return data as WorkoutDetail
    },

    async save(draft: WorkoutDraft) {
      const { data, error } = await database.rpc("workout_save", {
        p_payload: draft,
      })
      if (error) throw workoutFailure(error, "workout_save")
      if (typeof data !== "string") throw unavailable()
      return { id: data }
    },

    async delete(id) {
      const { data, error } = await database
        .from("workouts")
        .delete()
        .eq("id", id)
        .select("id")
        .maybeSingle()
      if (error) throw workoutFailure(error, "workout_delete")
      if (!data) throw new WorkoutError("Treino não encontrado.", "not_found")
    },

    async listActive() {
      const { data, error } = await database.rpc("workout_catalog_read")
      if (error) throw workoutFailure(error, "workout_catalog_read")
      return data as WorkoutCatalog
    },

    async mediaUrl(id, poster) {
      const { data: path, error: pathError } = await database.rpc(
        "workout_media_path",
        { p_media_id: id, p_poster: poster }
      )
      if (pathError) throw workoutFailure(pathError, "workout_media_path")
      if (typeof path !== "string")
        throw new WorkoutError("Mídia não encontrada.", "not_found")

      const signed = await database.storage
        .from(catalogMediaBucket)
        .createSignedUrl(path, 300)
      if (signed.error) throw unavailable()
      return signed.data.signedUrl
    },
  }
}
