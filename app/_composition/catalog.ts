import "server-only"

import { createCatalogService } from "@/features/catalog/application/use-cases/catalog-service"
import { createSupabaseCatalogRepository } from "@/features/catalog/infrastructure/supabase/catalog-repository"

export async function getCatalogService() {
  const repository = await createSupabaseCatalogRepository()
  return createCatalogService(repository)
}
