import { catalogResponse } from "@/features/catalog/infrastructure/http/catalog-http"
import { cleanupCatalog } from "@/features/catalog/infrastructure/storage/catalog-cleanup"

export function POST(request: Request) {
  return catalogResponse(() => cleanupCatalog(request), {
    route: "/api/catalog/cleanup",
    operation: "cleanup_catalog_media",
    action: "cleanup",
    entity: "media",
  })
}
