import { catalogResponse, catalogUpload } from "@/features/catalog/management-server"

export function POST(request: Request) { return catalogResponse(() => catalogUpload(request)) }
