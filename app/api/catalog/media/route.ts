import { catalogResponse } from "@/features/catalog/infrastructure/http/catalog-http"
import { catalogMedia } from "@/features/catalog/infrastructure/storage/catalog-media"

export function GET(request: Request) { return catalogResponse(() => catalogMedia(request)) }
