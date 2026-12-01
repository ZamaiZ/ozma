import { catalogResponse } from "@/features/catalog/infrastructure/http/catalog-http"
import { catalogUpload } from "@/features/catalog/infrastructure/storage/catalog-media"

export const runtime = "nodejs"
export const maxDuration = 300

export function POST(request: Request) {
  return catalogResponse(() => catalogUpload(request), {
    route: "/api/catalog/upload",
    operation: "upload_catalog_media",
    action: "upload",
    entity: "exercise",
  })
}
