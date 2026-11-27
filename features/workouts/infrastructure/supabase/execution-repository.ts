import "server-only"

import type { SupabaseClient } from "@supabase/supabase-js"
import { WorkoutError } from "../../application/errors"
import type { WorkoutExecution, WorkoutExecutionCommand } from "../../application/contracts/execution"
import type { WorkoutExecutionRepository } from "../../application/ports/execution-repository"

function executionFailure(error: { code?: string; message?: string; details?: string | null }) {
  if (error.code === "42501")
    return new WorkoutError("Entre novamente para continuar.", "unauthenticated")
  if (error.code === "P0002")
    return new WorkoutError("Execução não encontrada.", "not_found")
  if (error.code === "23505")
    return new WorkoutError("Já existe um treino em execução nesta conta.", "in_use")
  if (error.code === "P0001" && error.details) {
    try {
      const detail = JSON.parse(error.details) as { code?: string; field?: string | null }
      return new WorkoutError(
        error.message ?? "Não foi possível atualizar a execução.",
        detail.code ?? "validation",
        detail.field ? [{ field: detail.field, message: error.message ?? "Valor inválido." }] : []
      )
    } catch {
      return new WorkoutError("Não foi possível atualizar a execução.", "unavailable")
    }
  }
  return new WorkoutError("Não foi possível atualizar a execução.", "unavailable")
}

export function createSupabaseWorkoutExecutionRepository(database: SupabaseClient): WorkoutExecutionRepository {
  return {
    async list() {
      const { data, error } = await database.rpc("workout_execution_read", { p_session_id: null })
      if (error) throw executionFailure(error)
      return (data ?? []) as WorkoutExecution[]
    },
    async get(sessionId) {
      const { data, error } = await database.rpc("workout_execution_read", { p_session_id: sessionId })
      if (error) throw executionFailure(error)
      if (!data) throw new WorkoutError("Execução não encontrada.", "not_found")
      return data as WorkoutExecution
    },
    async command(command: WorkoutExecutionCommand) {
      const { data, error } = await database.rpc("workout_execution_command", { p_payload: command })
      if (error) throw executionFailure(error)
      if (!data) throw new WorkoutError("Não foi possível atualizar a execução.", "unavailable")
      return data as WorkoutExecution
    },
    async subscribePush(subscription) {
      const { error } = await database.rpc("workout_push_subscribe", {
        p_endpoint: subscription.endpoint,
        p_p256dh: subscription.p256dh,
        p_auth: subscription.auth,
      })
      if (error) throw executionFailure(error)
    },
    async unsubscribePush(endpoint) {
      const { error } = await database.rpc("workout_push_unsubscribe", { p_endpoint: endpoint })
      if (error) throw executionFailure(error)
    },
  }
}
