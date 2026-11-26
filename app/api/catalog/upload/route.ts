import { catalogResponse } from "@/features/catalog/infrastructure/http/catalog-http"
import { catalogUpload } from "@/features/catalog/infrastructure/storage/catalog-media"

export const runtime = "nodejs"
export const maxDuration = 300

export function POST(request: Request) { return catalogResponse(() => catalogUpload(request)) }
