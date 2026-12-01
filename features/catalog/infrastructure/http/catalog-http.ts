import "server-only"

import { z } from "zod"
import { CatalogError } from "@/features/catalog/application/errors"
import { maxCatalogRequestBodyBytes } from "@/features/catalog/config/http"
import { logServerDiagnostic } from "@/infrastructure/diagnostics/server"

export const privateHeaders = { "Cache-Control": "private, no-store" }

export async function jsonBody(request: Request) {
  if (
    request.headers.get("origin") &&
    request.headers.get("origin") !== new URL(request.url).origin
  ) {
    throw new CatalogError("Origem inválida.", "forbidden")
  }
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    throw new CatalogError("Formato inválido.", "validation")
  const reader = request.body?.getReader()
  if (!reader) throw new CatalogError("Solicitação vazia.", "validation")
  let size = 0
  const parts: Uint8Array[] = []
  for (;;) {
    const part = await reader.read()
    if (part.done) break
    size += part.value.byteLength
    if (size > maxCatalogRequestBodyBytes) {
      await reader.cancel()
      throw new CatalogError("Solicitação muito grande.", "validation")
    }
    parts.push(part.value)
  }
  try {
    return JSON.parse(Buffer.concat(parts).toString("utf8"))
  } catch {
    throw new CatalogError("Solicitação inválida.", "validation")
  }
}
export async function catalogResponse(
  action: () => Promise<unknown>,
  context: {
    route: string
    operation?: string
    action?: string
    entity?: string
    operationId?: string
  } = { route: "/api/catalog" }
) {
  try {
    const data = await action()
    if (data instanceof Response) return data
    return Response.json(data, { headers: privateHeaders })
  } catch (e) {
    let err: CatalogError
    if (e instanceof CatalogError) {
      err = e
      if (err.code === "unavailable" && !err.diagnosticId) {
        const diagnostic = logServerDiagnostic(
          {
            area: "catalog",
            route: context.route,
            stage: "http.unavailable",
            action: context.action,
            operation: context.operation,
            entity: context.entity,
            operationId: context.operationId,
          },
          e
        )
        err = new CatalogError(
          err.message,
          err.code,
          err.issues,
          diagnostic.diagnosticCode,
          diagnostic.diagnosticId,
          diagnostic.diagnosticStage,
          diagnostic.diagnosticOperation,
          diagnostic.diagnosticCategory,
          diagnostic.diagnosticCause,
          diagnostic.diagnosticReference
        )
      }
    } else if (e instanceof z.ZodError) {
      err = new CatalogError("Confira os dados informados.", "validation")
    } else {
      const diagnostic = logServerDiagnostic(
        {
          area: "catalog",
          route: context.route,
          stage: "http.unexpected",
          action: context.action,
          operation: context.operation,
          entity: context.entity,
          operationId: context.operationId,
        },
        e
      )
      err = new CatalogError(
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
    const statuses: Record<string, number> = {
      forbidden: 403,
      unauthenticated: 401,
      validation: 400,
      conflict: 409,
      duplicate: 409,
      in_use: 409,
      expired: 410,
      not_found: 404,
    }
    return Response.json(
      {
        message: err.message,
        code: err.code,
        issues: err.issues,
        ...(err.diagnosticCode &&
        /^[0-9A-Z]{5}$/.test(err.diagnosticCode)
          ? { diagnosticCode: err.diagnosticCode }
          : {}),
        ...(err.diagnosticId ? { diagnosticId: err.diagnosticId } : {}),
        ...(err.diagnosticStage ? { diagnosticStage: err.diagnosticStage } : {}),
        ...(err.diagnosticOperation
          ? { diagnosticOperation: err.diagnosticOperation }
          : {}),
        ...(err.diagnosticCategory
          ? { diagnosticCategory: err.diagnosticCategory }
          : {}),
        ...(err.diagnosticCause ? { diagnosticCause: err.diagnosticCause } : {}),
        ...(err.diagnosticReference
          ? { diagnosticReference: err.diagnosticReference }
          : {}),
      },
      { status: statuses[err.code] ?? 503, headers: privateHeaders }
    )
  }
}
