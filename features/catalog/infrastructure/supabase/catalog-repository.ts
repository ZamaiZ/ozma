import "server-only"

import type { CatalogRepository } from "@/features/catalog/application/ports/catalog-repository"
import { catalogAdmin, catalogRpc } from "./catalog-admin"

export async function createSupabaseCatalogRepository(): Promise<CatalogRepository> {
  const database = await catalogAdmin()

  return {
    read: (query) => catalogRpc(database, "catalog_read", query),
    execute: (command) => catalogRpc(database, "catalog_command", command),
  }
}
