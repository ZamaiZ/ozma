import { catalogResponse, cleanupCatalog } from "@/features/catalog/management-server"

export function POST(request: Request) { return catalogResponse(() => cleanupCatalog(request)) }
