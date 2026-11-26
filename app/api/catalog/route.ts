import { catalogResponse, jsonBody } from "@/features/catalog/infrastructure/http/catalog-http"
import { catalogReadSchema, catalogCommandSchema } from "@/features/catalog/validation/schema"
import { getCatalogService } from "@/app/_composition/catalog"
import { cleanupCatalogAfterExerciseDelete } from "@/features/catalog/infrastructure/storage/catalog-cleanup"

export function GET(request: Request) {
  return catalogResponse(async () => {
    const query = catalogReadSchema.parse(Object.fromEntries(new URL(request.url).searchParams))
    const catalog = await getCatalogService()
    return catalog.read(query)
  })
}
export function POST(request: Request) {
  return catalogResponse(async () => {
    const input = catalogCommandSchema.parse(await jsonBody(request))
    const catalog = await getCatalogService()
    const result = await catalog.execute(input)
    if (input.action === "delete" && input.entity === "exercise")
      await cleanupCatalogAfterExerciseDelete()
    return result
  })
}
