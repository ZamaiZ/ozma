import "server-only"

import { createSupabaseServerClient } from "@/infrastructure/supabase/server"
import { CatalogError } from "@/features/catalog/application/errors"

export const catalogUnavailable = () =>
  new CatalogError(
    "O catálogo está indisponível. Tente novamente.",
    "unavailable"
  )

export function catalogUnavailableAt(stage: string, error?: unknown) {
  const details =
    typeof error === "object" && error !== null
      ? (error as { code?: unknown; status?: unknown })
      : {}
  const diagnosticCode =
    typeof details.code === "string" &&
    /^[0-9A-Z]{5}$/.test(details.code)
      ? details.code
      : undefined
  const status =
    typeof details.status === "number" &&
    Number.isInteger(details.status) &&
    details.status >= 100 &&
    details.status <= 599
      ? details.status
      : undefined
  console.error("[catalog]", { stage, diagnosticCode, status })
  return new CatalogError(
    "O catálogo está indisponível. Tente novamente.",
    "unavailable",
    [],
    diagnosticCode
  )
}

export async function catalogAdmin() {
  const db = await createSupabaseServerClient()
  const { data, error } = await db.auth.getClaims()
  if (error || !data?.claims.sub)
    throw new CatalogError("Entre novamente para continuar.", "unauthenticated")
  const role = await db.rpc("is_platform_admin")
  if (role.error) throw catalogUnavailableAt("admin_role", role.error)
  if (role.data !== true)
    throw new CatalogError("Acesso administrativo obrigatório.", "forbidden")
  return db
}

export async function catalogRpc(
  db: Awaited<ReturnType<typeof catalogAdmin>>,
  fn: "catalog_command" | "catalog_read",
  payload: object
) {
  const { data, error } = await db.rpc(fn, { p: payload })
  if (error) {
    if (error.code === "42501")
      throw new CatalogError("Acesso administrativo obrigatório.", "forbidden")
    if (error.code === "23503")
      throw new CatalogError("Este registro está em uso.", "in_use")
    if (error.code === "P0001" && error.details) {
      let issue
      try {
        issue = JSON.parse(error.details)
      } catch {
        throw catalogUnavailableAt(fn, error)
      }
      throw new CatalogError(error.message, issue.code ?? "validation", [
        {
          clientId: issue.clientId ?? undefined,
          field: issue.field ?? undefined,
          message: error.message,
        },
      ])
    }
    throw catalogUnavailableAt(fn, error)
  }
  if (data === null)
    throw new CatalogError("Registro não encontrado.", "not_found")
  return data
}
