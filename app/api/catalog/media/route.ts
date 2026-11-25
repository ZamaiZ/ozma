import { catalogResponse, catalogMedia } from "@/features/catalog/management-server"

export function GET(request: Request) { return catalogResponse(() => catalogMedia(request)) }
