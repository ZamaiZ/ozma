import "server-only"

import { z } from "zod"
import { WorkoutError } from "../../application/errors"
import { logServerDiagnostic } from "@/infrastructure/diagnostics/server"

export const workoutPrivateHeaders = {
  "Cache-Control": "private, no-store",
  "Vary": "Cookie",
}

const maxBodyBytes = 512 * 1024

export async function workoutJsonBody(request: Request) {
  const requestOrigin = new URL(request.url).origin
  const origin = request.headers.get("origin")
  if (origin && origin !== requestOrigin)
    throw new WorkoutError("Origem inválida.", "forbidden")
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    throw new WorkoutError("Formato inválido.", "validation")

  const reader = request.body?.getReader()
  if (!reader) throw new WorkoutError("Solicitação vazia.", "validation")
  const chunks: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > maxBodyBytes) {
      await reader.cancel()
      throw new WorkoutError("Solicitação muito grande.", "validation")
    }
    chunks.push(value)
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown
  } catch {
    throw new WorkoutError("Solicitação inválida.", "validation")
  }
}

export async function workoutResponse(
  action: () => Promise<unknown>,
  context: {
    route: string
    operation?: string
    action?: string
    entity?: string
  } = { route: "/api/workouts" }
) {
  try {
    const data = await action()
    if (data instanceof Response) return data
    return Response.json(data, { headers: workoutPrivateHeaders })
  } catch (error) {
    let failure: WorkoutError
    if (error instanceof WorkoutError) {
      failure = error
      if (failure.code === "unavailable" && !failure.diagnosticId) {
        const diagnostic = logServerDiagnostic(
          {
            area: "workout",
            route: context.route,
            stage: "http.unavailable",
            action: context.action,
            operation: context.operation,
            entity: context.entity,
          },
          error
        )
        failure = new WorkoutError(
          failure.message,
          failure.code,
          failure.issues,
          diagnostic.diagnosticCode,
          diagnostic.diagnosticId,
          diagnostic.diagnosticStage,
          diagnostic.diagnosticOperation,
          diagnostic.diagnosticCategory,
          diagnostic.diagnosticCause,
          diagnostic.diagnosticReference
        )
      }
    } else if (error instanceof z.ZodError) {
      failure = new WorkoutError("Confira os dados informados.", "validation")
    } else {
      const diagnostic = logServerDiagnostic(
        {
          area: "workout",
          route: context.route,
          stage: "http.unexpected",
          action: context.action,
          operation: context.operation,
          entity: context.entity,
        },
        error
      )
      failure = new WorkoutError(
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
    const statuses: Record<string, number> = {
      unauthenticated: 401,
      forbidden: 403,
      validation: 400,
      inactive: 409,
      in_use: 409,
      conflict: 409,
      not_found: 404,
      too_short: 409,
    }
    return Response.json(
      {
        message: failure.message,
        code: failure.code,
        issues: failure.issues,
        ...(failure.diagnosticCode &&
        /^[0-9A-Z]{5}$/.test(failure.diagnosticCode)
          ? { diagnosticCode: failure.diagnosticCode }
          : {}),
        ...(failure.diagnosticId ? { diagnosticId: failure.diagnosticId } : {}),
        ...(failure.diagnosticStage
          ? { diagnosticStage: failure.diagnosticStage }
          : {}),
        ...(failure.diagnosticOperation
          ? { diagnosticOperation: failure.diagnosticOperation }
          : {}),
        ...(failure.diagnosticCategory
          ? { diagnosticCategory: failure.diagnosticCategory }
          : {}),
        ...(failure.diagnosticCause
          ? { diagnosticCause: failure.diagnosticCause }
          : {}),
        ...(failure.diagnosticReference
          ? { diagnosticReference: failure.diagnosticReference }
          : {}),
      },
      {
        status: statuses[failure.code] ?? 503,
        headers: workoutPrivateHeaders,
      }
    )
  }
}
