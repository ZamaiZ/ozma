import "server-only"

import type { SupabaseClient } from "@supabase/supabase-js"
import { logServerDiagnostic } from "@/infrastructure/diagnostics/server"
import { WorkoutError } from "../../application/errors"
import type {
  WorkoutExecution,
  WorkoutExecutionCommand,
  WorkoutExecutionDiscardResult,
} from "../../application/contracts/execution"
import type { WorkoutExecutionRepository } from "../../application/ports/execution-repository"
import { workoutUnavailableAt } from "./workout-repository"

type ExecutionFailureDetails = {
  code?: string
  message?: string
  details?: string | null
  hint?: string | null
  status?: number
  statusCode?: number
}

type ExecutionDiagnosticContext = {
  route: string
  operation: string
  action: string
  entity: string
  rpc: string
  operationId?: string
}

function diagnosticFailure(
  error: unknown,
  context: ExecutionDiagnosticContext,
  durationMs: number,
  message = "Não foi possível atualizar a execução.",
  code = "unavailable",
  issues: { field?: string; message: string }[] = []
) {
  const diagnostic = logServerDiagnostic(
    {
      area: "workout",
      ...context,
      stage: `rpc.${context.rpc}`,
      durationMs,
    },
    error
  )
  return new WorkoutError(
    message,
    code,
    issues,
    diagnostic.diagnosticCode,
    diagnostic.diagnosticId,
    diagnostic.diagnosticStage,
    diagnostic.diagnosticOperation,
    diagnostic.diagnosticCategory,
    diagnostic.diagnosticCause,
    diagnostic.diagnosticReference
  )
}

function executionFailure(
  error: ExecutionFailureDetails,
  context: ExecutionDiagnosticContext,
  durationMs: number
) {
  if (error.code === "42501")
    return diagnosticFailure(error, context, durationMs, "Entre novamente para continuar.", "unauthenticated")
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
      return diagnosticFailure(error, context, durationMs)
    }
  }
  return diagnosticFailure(error, context, durationMs)
}

async function executionQuery<T>(
  run: () => PromiseLike<{ data: T; error: ExecutionFailureDetails | null }>,
  context: ExecutionDiagnosticContext
): Promise<T> {
  const startedAt = Date.now()
  try {
    const { data, error } = await run()
    const durationMs = Date.now() - startedAt
    if (error) throw executionFailure(error, context, durationMs)
    return data
  } catch (error) {
    if (error instanceof WorkoutError) throw error
    throw workoutUnavailableAt(`rpc.${context.rpc}.throw`, error, {
      ...context,
      durationMs: Date.now() - startedAt,
    })
  }
}

export function createSupabaseWorkoutExecutionRepository(database: SupabaseClient): WorkoutExecutionRepository {
  return {
    async list() {
      const data = await executionQuery(
        () => database.rpc("workout_execution_read", { p_session_id: null }),
        {
          route: "/api/workout-executions",
          operation: "read_workout_execution",
          action: "list",
          entity: "workout_execution",
          rpc: "workout_execution_read",
        }
      )
      return (data ?? []) as WorkoutExecution[]
    },
    async get(sessionId) {
      const data = await executionQuery(
        () => database.rpc("workout_execution_read", { p_session_id: sessionId }),
        {
          route: "/api/workout-executions",
          operation: "read_workout_execution",
          action: "read",
          entity: "workout_execution",
          rpc: "workout_execution_read",
        }
      )
      if (!data) throw new WorkoutError("Execução não encontrada.", "not_found")
      return data as WorkoutExecution
    },
    async command(command: WorkoutExecutionCommand): Promise<WorkoutExecution | WorkoutExecutionDiscardResult> {
      const data = await executionQuery(
        () => database.rpc("workout_execution_command", { p_payload: command }),
        {
          route: "/api/workout-executions",
          operation: "update_workout_execution",
          action: command.type,
          entity: "workout_execution",
          rpc: "workout_execution_command",
          operationId: command.operationId,
        }
      )
      if (!data)
        throw workoutUnavailableAt(
          "rpc.workout_execution_command.response_shape",
          new Error("Execution command returned no data."),
          {
            route: "/api/workout-executions",
            operation: "update_workout_execution",
            action: command.type,
            entity: "workout_execution",
            rpc: "workout_execution_command",
            operationId: command.operationId,
          }
        )
      return data as WorkoutExecution | WorkoutExecutionDiscardResult
    },
    async subscribePush(subscription) {
      await executionQuery(
        () => database.rpc("workout_push_subscribe", {
          p_endpoint: subscription.endpoint,
          p_p256dh: subscription.p256dh,
          p_auth: subscription.auth,
        }),
        {
          route: "/api/workout-push/subscription",
          operation: "subscribe_push",
          action: "subscribe",
          entity: "push_subscription",
          rpc: "workout_push_subscribe",
        }
      )
    },
    async unsubscribePush(endpoint) {
      await executionQuery(
        () => database.rpc("workout_push_unsubscribe", { p_endpoint: endpoint }),
        {
          route: "/api/workout-push/subscription",
          operation: "unsubscribe_push",
          action: "unsubscribe",
          entity: "push_subscription",
          rpc: "workout_push_unsubscribe",
        }
      )
    },
  }
}
