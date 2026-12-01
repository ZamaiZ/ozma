import { catalogResponse, jsonBody } from "@/features/catalog/infrastructure/http/catalog-http"
import { catalogReadSchema, catalogCommandSchema } from "@/features/catalog/validation/schema"
import { getCatalogService } from "@/app/_composition/catalog"
import { cleanupCatalogAfterExerciseDelete } from "@/features/catalog/infrastructure/storage/catalog-cleanup"

export function GET(request: Request) {
  const diagnosticContext: {
    route: string
    operation: string
    action?: string
    entity?: string
  } = { route: "/api/catalog", operation: "read_catalog" }
  return catalogResponse(async () => {
    const query = catalogReadSchema.parse(Object.fromEntries(new URL(request.url).searchParams))
    diagnosticContext.action = query.action
    diagnosticContext.entity = "entity" in query ? query.entity : undefined
    diagnosticContext.operation = `read_catalog:${query.action}`
    const catalog = await getCatalogService({
      route: "/api/catalog",
      action: query.action,
      entity: "entity" in query ? query.entity : undefined,
      operation: `read_catalog:${query.action}`,
    })
    return catalog.read(query)
  }, diagnosticContext)
}
export function POST(request: Request) {
  const diagnosticContext: {
    route: string
    operation: string
    action?: string
    entity?: string
    operationId?: string
  } = { route: "/api/catalog", operation: "write_catalog" }
  return catalogResponse(async () => {
    const input = catalogCommandSchema.parse(await jsonBody(request))
    diagnosticContext.action = input.action
    diagnosticContext.entity = "entity" in input ? input.entity : undefined
    diagnosticContext.operationId = "operationId" in input ? input.operationId : undefined
    diagnosticContext.operation = `write_catalog:${input.action}`
    const catalog = await getCatalogService({
      route: "/api/catalog",
      action: input.action,
      entity: "entity" in input ? input.entity : undefined,
      operation: `write_catalog:${input.action}`,
      operationId: "operationId" in input ? input.operationId : undefined,
    })
    const result = await catalog.execute(input)
    if (input.action === "delete" && input.entity === "exercise")
      await cleanupCatalogAfterExerciseDelete()
    return result
  }, diagnosticContext)
}
