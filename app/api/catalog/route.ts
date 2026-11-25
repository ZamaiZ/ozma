import { catalogAdmin, catalogResponse, catalogRpc, jsonBody } from "@/features/catalog/management-server"
import { catalogReadSchema, catalogCommandSchema } from "@/features/catalog/schema"

export function GET(request: Request) {
  return catalogResponse(async () => {
    const db = await catalogAdmin()
    const query = catalogReadSchema.parse(Object.fromEntries(new URL(request.url).searchParams))
    return catalogRpc(db, "catalog_read", query)
  })
}
export function POST(request: Request) {
  return catalogResponse(async () => {
    const db = await catalogAdmin()
    const input = catalogCommandSchema.parse(await jsonBody(request))
    return catalogRpc(db, "catalog_command", input)
  })
}
