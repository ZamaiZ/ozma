import { catalogResponse } from "@/features/catalog/infrastructure/http/catalog-http"
import { cleanupCatalog } from "@/features/catalog/infrastructure/storage/catalog-media"

export function POST(request: Request) { return catalogResponse(() => cleanupCatalog(request)) }
