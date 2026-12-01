import "server-only"

import type { SupabaseClient } from "@supabase/supabase-js"
import { catalogMediaBucket } from "@/infrastructure/storage/buckets"
import { logServerDiagnostic } from "@/infrastructure/diagnostics/server"
import { WorkoutError } from "../../application/errors"
import type {
  WorkoutCatalog,
  WorkoutDetail,
  WorkoutDraft,
  WorkoutLibraryItem,
} from "../../application/contracts/workout"
import type { WorkoutCatalogReader } from "../../application/ports/workout-catalog"
import type { WorkoutRepository } from "../../application/ports/workout-repository"

export function workoutUnavailableAt(
  stage: string,
  error?: unknown,
  context: {
    route?: string
    operation?: string
    action?: string
    entity?: string
    rpc?: string
    operationId?: string
    durationMs?: number
  } = {}
): WorkoutError {
  const diagnostic = logServerDiagnostic(
    {
      area: "workout",
      route: context.route ?? "/api/workouts",
      stage,
      action: context.action,
      operation: context.operation,
      entity: context.entity,
      rpc: context.rpc,
      operationId: context.operationId,
      durationMs: context.durationMs,
    },
    error
  )
  return new WorkoutError(
    "Treinos indisponíveis no momento. Tente novamente.",
    "unavailable",
    [],
    diagnostic.diagnosticCode,
    diagnostic.diagnosticId,
    diagnostic.diagnosticStage,
    diagnostic.diagnosticOperation,
    diagnostic.diagnosticCategory,
    diagnostic.diagnosticCause,
    diagnostic.diagnosticReference
  )
}

function workoutFailure(
  error: {
    code?: string
    message?: string
    details?: string | null
    hint?: string | null
    status?: number
    statusCode?: number
  },
  stage: string,
  durationMs?: number,
  requestContext: {
    route?: string
    operation?: string
    action?: string
    entity?: string
    rpc?: string
  } = {}
): WorkoutError {
  const context = {
    route: requestContext.route,
    operation: requestContext.operation ?? stage,
    action: requestContext.action,
    entity: requestContext.entity,
    rpc: requestContext.rpc,
    durationMs,
  }
  if (error.code === "42501") {
    const diagnostic = logServerDiagnostic(
      {
        area: "workout",
        ...context,
        route: requestContext.route ?? "/api/workouts",
        stage,
      },
      error
    )
    return new WorkoutError(
      "Entre novamente para continuar.",
      "unauthenticated",
      [],
      diagnostic.diagnosticCode,
      diagnostic.diagnosticId,
      diagnostic.diagnosticStage,
      diagnostic.diagnosticOperation,
      diagnostic.diagnosticCategory,
      diagnostic.diagnosticCause,
      diagnostic.diagnosticReference
    )
  }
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
      return workoutUnavailableAt(stage, error, context)
    }
  }
  return workoutUnavailableAt(stage, error, context)
}

type WorkoutFailureDetails = {
  code?: string
  message?: string
  details?: string | null
  hint?: string | null
  status?: number
  statusCode?: number
}

async function workoutQuery<T>(
  run: () => PromiseLike<{ data: T; error: WorkoutFailureDetails | null }>,
  stage: string,
  requestContext: {
    route?: string
    operation?: string
    action?: string
    entity?: string
  },
  details: { action: string; entity: string; rpc?: string }
): Promise<T> {
  const startedAt = Date.now()
  const context = {
    ...requestContext,
    ...details,
    operation: requestContext.operation ?? stage,
  }
  try {
    const { data, error } = await run()
    const durationMs = Date.now() - startedAt
    if (error) throw workoutFailure(error, stage, durationMs, context)
    return data
  } catch (error) {
    if (error instanceof WorkoutError) throw error
    throw workoutUnavailableAt(`${stage}.throw`, error, {
      ...context,
      durationMs: Date.now() - startedAt,
    })
  }
}

export function createSupabaseWorkoutRepository(
  database: SupabaseClient,
  requestContext: {
    route?: string
    operation?: string
    action?: string
    entity?: string
  } = {}
): WorkoutRepository & WorkoutCatalogReader {
  return {
    async list() {
      const data = await workoutQuery(
        () => database.rpc("workout_library_read"),
        "workout_library_read",
        requestContext,
        { action: "list", entity: "workout", rpc: "workout_library_read" }
      )
      return (data ?? []) as WorkoutLibraryItem[]
    },

    async get(id) {
      const data = await workoutQuery(
        () => database.rpc("workout_detail_read", { p_workout_id: id }),
        "workout_detail_read",
        requestContext,
        { action: "read", entity: "workout", rpc: "workout_detail_read" }
      )
      if (!data) throw new WorkoutError("Treino não encontrado.", "not_found")
      return data as WorkoutDetail
    },

    async save(draft: WorkoutDraft) {
      const data = await workoutQuery(
        () => database.rpc("workout_save", { p_payload: draft }),
        "workout_save",
        requestContext,
        { action: draft.id ? "update" : "create", entity: "workout", rpc: "workout_save" }
      )
      if (typeof data !== "string")
        throw workoutUnavailableAt(
          "workout_save.response_shape",
          new Error("Expected workout_save to return a workout id."),
          {
            ...requestContext,
            operation: requestContext.operation ?? "workout_save",
            action: draft.id ? "update" : "create",
            entity: "workout",
            rpc: "workout_save",
          }
        )
      return { id: data }
    },

    async delete(id) {
      const data = await workoutQuery(
        () => database
          .from("workouts")
          .delete()
          .eq("id", id)
          .select("id")
          .maybeSingle(),
        "table.workouts.delete",
        requestContext,
        { action: "delete", entity: "workout" }
      )
      if (!data) throw new WorkoutError("Treino não encontrado.", "not_found")
    },

    async listActive() {
      const data = await workoutQuery(
        () => database.rpc("workout_catalog_read"),
        "workout_catalog_read",
        requestContext,
        { action: "list", entity: "exercise", rpc: "workout_catalog_read" }
      )
      return data as WorkoutCatalog
    },

    async mediaUrl(id, poster) {
      const path = await workoutQuery(
        () => database.rpc("workout_media_path", { p_media_id: id, p_poster: poster }),
        "workout_media_path",
        requestContext,
        { action: "read", entity: "media", rpc: "workout_media_path" }
      )
      if (typeof path !== "string")
        throw new WorkoutError("Mídia não encontrada.", "not_found")

      const startedAt = Date.now()
      const signed = await (async () => {
        try {
          return await database.storage
            .from(catalogMediaBucket)
            .createSignedUrl(path, 300)
        } catch (error) {
          throw workoutUnavailableAt("storage.create_signed_url.throw", error, {
            ...requestContext,
            operation: requestContext.operation ?? "read_workout_media",
            action: "read",
            entity: "media",
            durationMs: Date.now() - startedAt,
          })
        }
      })()
      if (signed.error)
        throw workoutUnavailableAt("storage.create_signed_url", signed.error, {
          route: requestContext.route ?? "/api/workouts/catalog/media",
          operation: requestContext.operation ?? "read_workout_media",
          action: "read",
          entity: "media",
          durationMs: Date.now() - startedAt,
        })
      return signed.data.signedUrl
    },
  }
}
