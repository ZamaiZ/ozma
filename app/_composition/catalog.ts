import "server-only"

import { createCatalogService } from "@/features/catalog/application/use-cases/catalog-service"
import { createSupabaseCatalogRepository } from "@/features/catalog/infrastructure/supabase/catalog-repository"

export async function getCatalogService(
  context: Parameters<typeof createSupabaseCatalogRepository>[0] = {}
) {
  const repository = await createSupabaseCatalogRepository(context)
  return createCatalogService(repository)
}
