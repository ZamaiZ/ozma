import "server-only"

import type { CatalogRepository } from "@/features/catalog/application/ports/catalog-repository"
import { catalogAdmin, catalogRpc } from "./catalog-admin"

export async function createSupabaseCatalogRepository(
  context: Parameters<typeof catalogAdmin>[0] = {}
): Promise<CatalogRepository> {
  const database = await catalogAdmin(context)

  return {
    read: (query) => catalogRpc(database, "catalog_read", query),
    execute: (command) => catalogRpc(database, "catalog_command", command),
  }
}
