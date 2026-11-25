import "server-only"

import { createHash } from "node:crypto"
import { createClient } from "@supabase/supabase-js"
import { z } from "zod"
import { createSupabaseServerClient } from "@/lib/supabase/server"
import { getSupabaseEnvironment } from "@/lib/supabase/config"
import { CatalogError } from "./contracts"
import { catalogUploadSchema } from "./schema"

const unavailable = () => new CatalogError("O catálogo está indisponível. Tente novamente.", "unavailable")
const bucket = "catalog-media"

function unavailableAt(stage: string, error?: unknown) {
  const details = typeof error === "object" && error !== null ? error as { code?: unknown; status?: unknown } : {}
  const code = typeof details.code === "string" && /^[A-Za-z][A-Za-z0-9_]{0,39}$/.test(details.code) ? details.code : undefined
  const status = typeof details.status === "number" && Number.isInteger(details.status) && details.status >= 100 && details.status <= 599 ? details.status : undefined
  console.error("[catalog]", { stage, code, status })
  return unavailable()
}

export async function catalogAdmin() {
  const db = await createSupabaseServerClient()
  const { data, error } = await db.auth.getClaims()
  if (error || !data?.claims.sub) throw new CatalogError("Entre novamente para continuar.", "unauthenticated")
  const role = await db.rpc("is_platform_admin")
  if (role.error) throw unavailableAt("admin_role", role.error)
  if (role.data !== true) throw new CatalogError("Acesso administrativo obrigatório.", "forbidden")
  return db
}

function storageService() {
  const secret = process.env.SUPABASE_SECRET_KEY?.trim() || process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  if (!secret) throw unavailableAt("storage_configuration")
  return createClient(getSupabaseEnvironment().url, secret, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } })
}

export async function catalogRpc(db: Awaited<ReturnType<typeof catalogAdmin>>, fn: "catalog_command" | "catalog_read", payload: object) {
  const { data, error } = await db.rpc(fn, { p: payload })
  if (error) {
    if (error.code === "42501") throw new CatalogError("Acesso administrativo obrigatório.", "forbidden")
    if (error.code === "23503") throw new CatalogError("Este registro está em uso.", "in_use")
    if (error.code === "P0001" && error.details) {
      let issue
      try { issue = JSON.parse(error.details) } catch { throw unavailable() }
      throw new CatalogError(error.message, issue.code ?? "validation", [{ clientId: issue.clientId ?? undefined, field: issue.field ?? undefined, message: error.message }])
    }
    throw unavailableAt(fn, error)
  }
  if (data === null) throw new CatalogError("Registro não encontrado.", "not_found")
  return data
}

export async function jsonBody(request: Request) {
  if (request.headers.get("origin") && request.headers.get("origin") !== new URL(request.url).origin) {
    throw new CatalogError("Origem inválida.", "forbidden")
  }
  if (!request.headers.get("content-type")?.startsWith("application/json")) throw new CatalogError("Formato inválido.", "validation")
  const reader = request.body?.getReader()
  if (!reader) throw new CatalogError("Solicitação vazia.", "validation")
  let size = 0
  const parts: Uint8Array[] = []
  for (;;) {
    const part = await reader.read()
    if (part.done) break
    size += part.value.byteLength
    if (size > 128 * 1024) { await reader.cancel(); throw new CatalogError("Solicitação muito grande.", "validation") }
    parts.push(part.value)
  }
  try { return JSON.parse(Buffer.concat(parts).toString("utf8")) } catch { throw new CatalogError("Solicitação inválida.", "validation") }
}
const privateHeaders = { "Cache-Control": "private, no-store" }
export async function catalogResponse(action: () => Promise<unknown>) {
  try {
    const data = await action()
    if (data instanceof Response) return data
    return Response.json(data, { headers: privateHeaders })
  } catch (e) {
    const err = e instanceof CatalogError ? e : e instanceof z.ZodError ? new CatalogError("Confira os dados informados.", "validation") : unavailable()
    const statuses: Record<string, number> = { forbidden: 403, unauthenticated: 401, validation: 400, conflict: 409, duplicate: 409, in_use: 409, expired: 410, not_found: 404 }
    return Response.json({ message: err.message, code: err.code, issues: err.issues }, { status: statuses[err.code] ?? 503, headers: privateHeaders })
  }
}

function matchesFormat(bytes: Buffer, mime: string) {
  switch (mime) {
    case "image/jpeg": return bytes.subarray(0, 3).equals(Buffer.from([255, 216, 255]))
    case "image/png": return bytes.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex"))
    case "image/gif": return ["GIF87a", "GIF89a"].includes(bytes.toString("ascii", 0, 6))
    case "image/webp": return bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP"
    case "video/mp4": return bytes.length >= 16 && bytes.toString("ascii", 4, 8) === "ftyp"
    case "video/webm": return bytes.subarray(0, 4).equals(Buffer.from("1a45dfa3", "hex")) && bytes.subarray(0, 4096).includes(Buffer.from("webm"))
    default: return false
  }
}

export async function catalogUpload(request: Request) {
  const db = await catalogAdmin()
  const input = catalogUploadSchema.parse(await jsonBody(request))
  const entry = await catalogRpc(db, "catalog_command", { ...input, action: "upload" }) as { path: string; digest: string; size: number; mimeType: string }
  const path = entry.path + "/" + input.kind
  const service = storageService()
  const storage = service.storage.from(bucket)
  if (input.stage === "authorize") {
    let exists: Awaited<ReturnType<typeof storage.exists>>
    try { exists = await storage.exists(path) } catch (error) { throw unavailableAt("upload_exists", error) }
    if (exists.error) {
      const code = "code" in exists.error ? exists.error.code : undefined
      const missing = exists.data === false && (code === "NoSuchKey" || (code === undefined && exists.error.status === 404))
      if (!missing) throw unavailableAt("upload_exists", exists.error)
    }
    const environment = getSupabaseEnvironment()
    const endpoint = new URL(environment.url)
    if (/^[a-z0-9-]+\.supabase\.co$/i.test(endpoint.hostname)) {
      endpoint.hostname = endpoint.hostname.replace(/\.supabase\.co$/i, ".storage.supabase.co")
    }
    const uploadEndpoint = new URL("/storage/v1/upload/resumable", endpoint).toString()
    if (exists.data) return { uploadEndpoint, objectName: path, signedUrl: null, token: null, apiKey: environment.publishableKey, exists: true }
    const granted = await storage.createSignedUploadUrl(path, { upsert: false })
    if (granted.error) throw unavailableAt("upload_authorize", granted.error)
    return { uploadEndpoint, objectName: path, signedUrl: granted.data.signedUrl, token: granted.data.token, apiKey: environment.publishableKey, exists: false }
  }
  const info = await storage.info(path)
  if (info.error) throw unavailableAt("upload_info", info.error)
  const original = input.kind === "original"
  const mime = original ? entry.mimeType : "image/jpeg"
  const invalid = () => new CatalogError("O conteúdo recebido não corresponde ao arquivo.", "validation", [{ clientId: input.clientId, field: "media", message: "Selecione um arquivo com formato válido." }])
  const maxSize = original ? entry.size : 512 * 1024
  if ((info.data.size !== undefined && info.data.size > maxSize) || (info.data.contentType && info.data.contentType !== mime)) throw invalid()
  const signed = await storage.createSignedUrl(path, 60)
  if (signed.error) throw unavailableAt("upload_sign_download", signed.error)
  let download: Response
  try { download = await fetch(signed.data.signedUrl, { cache: "no-store" }) } catch (error) { throw unavailableAt("upload_download", error) }
  if (!download.ok || !download.body) throw unavailableAt("upload_download", { status: download.status })
  const reader = download.body.getReader()
  let size = 0
  const hash = createHash("sha256")
  let prefix = Buffer.alloc(0)
  for (;;) {
    const chunk = await reader.read()
    if (chunk.done) break
    size += chunk.value.length
    if (size > maxSize) { await reader.cancel(); throw invalid() }
    hash.update(chunk.value)
    if (prefix.length < 4096) prefix = Buffer.concat([prefix, chunk.value.subarray(0, 4096 - prefix.length)])
  }
  const digest = hash.digest("hex")
  if (!matchesFormat(prefix, mime) || (original && (size !== entry.size || digest !== entry.digest))) throw invalid()
  const receipt = await service.from("catalog_verified_uploads").upsert({ path, object_id: info.data.id, digest })
  if (receipt.error) throw unavailableAt("upload_receipt", receipt.error)
  return { verified: true }
}

export async function catalogMedia(request: Request) {
  const db = await catalogAdmin()
  const params = new URL(request.url).searchParams
  const id = z.uuid().parse(params.get("id"))
  const download = params.get("download") === "1"
  const path = await catalogRpc(db, "catalog_read", { action: "media", id, poster: download ? null : params.get("poster") })
  const result = await db.storage.from(bucket).createSignedUrl(path, 300)
  if (result.error) throw unavailable()
  if (download) {
    const rawName = params.get("filename") ?? ""
    const filename = Array.from(rawName.replace(/[\u0000-\u001f\u007f-\u009f/\\:*?"<>|]/g, "_").trim()).slice(0, 255).join("") || "arquivo"
    const url = new URL(result.data.signedUrl)
    url.searchParams.set("download", filename)
    return Response.json({ url: url.toString() }, { headers: { ...privateHeaders, "Referrer-Policy": "no-referrer" } })
  }
  return new Response(null, { status: 307, headers: { ...privateHeaders, Location: result.data.signedUrl, "Referrer-Policy": "no-referrer" } })
}

export async function cleanupCatalog(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get("authorization") !== "Bearer " + secret) throw new CatalogError("Acesso negado.", "forbidden")
  const service = storageService()
  const candidates = await service.rpc("catalog_cleanup_candidates")
  if (candidates.error) throw unavailable()
  const paths = (candidates.data as { path: string }[]).map(row => row.path)
  if (paths.length) {
    const removed = await service.storage.from(bucket).remove(paths)
    if (removed.error) throw unavailable()
    const receipts = await service.from("catalog_verified_uploads").delete().in("path", paths)
    if (receipts.error) throw unavailable()
  }
  return { removed: paths.length }
}
