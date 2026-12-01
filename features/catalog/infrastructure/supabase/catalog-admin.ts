import "server-only"

import { createSupabaseServerClient } from "@/infrastructure/supabase/server"
import { logServerDiagnostic } from "@/infrastructure/diagnostics/server"
import { CatalogError } from "@/features/catalog/application/errors"

export function catalogUnavailableAt(
  stage: string,
  error?: unknown,
  context: {
    route?: string
    action?: string
    phase?: string
    operation?: string
    entity?: string
    rpc?: string
    operationId?: string
    durationMs?: number
  } = {}
) {
  const diagnostic = logServerDiagnostic(
    {
      area: "catalog",
      route:
        context.route ??
        (stage.startsWith("upload_") ? "/api/catalog/upload" : "/api/catalog"),
      stage,
      action: context.action,
      phase: context.phase,
      operation: context.operation ?? stage,
      entity: context.entity,
      rpc: context.rpc,
      operationId: context.operationId,
      durationMs: context.durationMs,
    },
    error
  )
  return new CatalogError(
    "O catálogo está indisponível. Tente novamente.",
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

export async function catalogRequest<T>(
  stage: string,
  request: () => PromiseLike<{ data: T; error: unknown | null }>,
  context: Parameters<typeof catalogUnavailableAt>[2] = {}
): Promise<T> {
  const startedAt = Date.now()
  try {
    const { data, error } = await request()
    if (error)
      throw catalogUnavailableAt(stage, error, {
        ...context,
        durationMs: Date.now() - startedAt,
      })
    return data
  } catch (error) {
    if (error instanceof CatalogError) throw error
    throw catalogUnavailableAt(`${stage}.throw`, error, {
      ...context,
      durationMs: Date.now() - startedAt,
    })
  }
}

export async function catalogAdmin(
  context: {
    route?: string
    action?: string
    operation?: string
    entity?: string
    operationId?: string
  } = {}
) {
  let db: Awaited<ReturnType<typeof createSupabaseServerClient>>
  try {
    db = await createSupabaseServerClient()
  } catch (error) {
    throw catalogUnavailableAt("supabase_client.init", error, context)
  }
  const authStartedAt = Date.now()
  let claims: Awaited<ReturnType<typeof db.auth.getClaims>>
  try {
    claims = await db.auth.getClaims()
  } catch (error) {
    throw catalogUnavailableAt("auth.getClaims", error, {
      ...context,
      operation: context.operation ?? "catalog_access",
      durationMs: Date.now() - authStartedAt,
    })
  }
  const { data, error } = claims
  if (error) {
    const diagnostic = logServerDiagnostic(
      {
        area: "catalog",
        route: context.route ?? "/api/catalog",
        stage: "auth.getClaims",
        action: context.action ?? "authorize",
        operation: context.operation ?? "catalog_access",
        entity: context.entity,
        operationId: context.operationId,
        durationMs: Date.now() - authStartedAt,
      },
      error
    )
    throw new CatalogError(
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
  if (!data?.claims.sub)
    throw new CatalogError("Entre novamente para continuar.", "unauthenticated")
  const roleStartedAt = Date.now()
  const role = await (async () => {
    try {
      return await db.rpc("is_platform_admin")
    } catch (error) {
      throw catalogUnavailableAt("admin_role.throw", error, {
        rpc: "is_platform_admin",
        ...context,
        action: context.action ?? "authorize",
        operation: context.operation ?? "catalog_access",
        durationMs: Date.now() - roleStartedAt,
      })
    }
  })()
  if (role.error)
    throw catalogUnavailableAt("admin_role", role.error, {
      rpc: "is_platform_admin",
      ...context,
      action: "authorize",
      operation: context.operation ?? "catalog_access",
      durationMs: Date.now() - roleStartedAt,
    })
  if (role.data !== true)
    throw new CatalogError("Acesso administrativo obrigatório.", "forbidden")
  return db
}

export async function catalogRpc(
  db: Awaited<ReturnType<typeof catalogAdmin>>,
  fn: "catalog_command" | "catalog_read",
  payload: object,
  diagnosticContext: { route?: string; entity?: string } = {}
) {
  const command = payload as {
    action?: unknown
    stage?: unknown
    entity?: unknown
    operationId?: unknown
  }
  const rpcAction = typeof command.action === "string" ? command.action : undefined
  const phase = typeof command.stage === "string" ? command.stage : undefined
  const action = rpcAction ?? phase
  const entity =
    typeof command.entity === "string" ? command.entity : diagnosticContext.entity
  const operation = [
    fn,
    rpcAction,
    phase && phase !== action ? phase : undefined,
    entity && entity !== action ? entity : undefined,
  ]
    .filter(Boolean)
    .join(":")
  const context = {
    route:
      diagnosticContext.route ??
      (rpcAction === "upload" ? "/api/catalog/upload" : "/api/catalog"),
    action,
    phase: phase !== action ? phase : undefined,
    operation,
    entity,
    rpc: fn,
    operationId:
      typeof command.operationId === "string" ? command.operationId : undefined,
  }
  const startedAt = Date.now()
  const { data, error } = await (async () => {
    try {
      return await db.rpc(fn, { p: payload })
    } catch (thrown) {
      throw catalogUnavailableAt(`rpc.${fn}.throw`, thrown, {
        ...context,
        durationMs: Date.now() - startedAt,
      })
    }
  })()
  const rpcContext = { ...context, durationMs: Date.now() - startedAt }
  if (error) {
    if (error.code === "42501") {
      const diagnostic = logServerDiagnostic(
        {
          area: "catalog",
          route: context.route,
          stage: "rpc.permission_denied",
          action,
          phase: context.phase,
          operation,
          entity,
          rpc: fn,
          operationId: context.operationId,
          durationMs: rpcContext.durationMs,
        },
        error
      )
      throw new CatalogError(
        "Acesso administrativo obrigatório.",
        "forbidden",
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
    if (error.code === "23503")
      throw new CatalogError("Este registro está em uso.", "in_use")
    if (error.code === "P0001" && error.details) {
      let issue
      try {
        issue = JSON.parse(error.details)
      } catch {
        throw catalogUnavailableAt("rpc.invalid_error_details", error, rpcContext)
      }
      throw new CatalogError(error.message, issue.code ?? "validation", [
        {
          clientId: issue.clientId ?? undefined,
          field: issue.field ?? undefined,
          message: error.message,
        },
      ])
    }
    throw catalogUnavailableAt(`rpc.${fn}`, error, rpcContext)
  }
  if (data === null)
    throw new CatalogError("Registro não encontrado.", "not_found")
  return data
}
