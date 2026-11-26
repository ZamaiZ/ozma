import { createHash } from "node:crypto"
import { createClient } from "@supabase/supabase-js"
import {
  convertCatalogMediaToWebm,
  webmFilename,
} from "../features/catalog/infrastructure/media/webm-converter.mjs"

if (typeof process.loadEnvFile === "function") {
  for (const envFile of [".env.local", ".env"]) {
    try {
      process.loadEnvFile(envFile)
    } catch (error) {
      if (!(error instanceof Error) || !("code" in error) || error.code !== "ENOENT")
        throw error
    }
  }
}

const supabaseUrl = process.env.SUPABASE_URL?.trim()
const serviceKey =
  process.env.SUPABASE_SECRET_KEY?.trim() ||
  process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
if (!supabaseUrl || !serviceKey) {
  throw new Error("Configure SUPABASE_URL e a chave de serviço no ambiente.")
}

const client = createClient(supabaseUrl, serviceKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
})
const bucket = "catalog-media"
const pageSize = 250
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex")

async function uploadVerified(path, asset, sourceDigest) {
  const storage = client.storage.from(bucket)
  const uploaded = await storage.upload(path, asset.bytes, {
    contentType: "video/webm",
    upsert: true,
  })
  if (uploaded.error) throw new Error("falha ao enviar saída WebM")

  const info = await storage.info(path)
  if (
    info.error ||
    info.data.contentType !== "video/webm" ||
    info.data.size !== asset.size
  ) {
    throw new Error("a saída WebM não passou pela verificação de storage")
  }

  const receipt = await client.from("catalog_verified_uploads").upsert({
    path,
    object_id: info.data.id,
    digest: asset.digest,
    source_digest: sourceDigest,
  })
  if (receipt.error) throw new Error("falha ao registrar verificação WebM")
}

async function migrate(row) {
  const uploadPath = row.path.match(
    /^([0-9a-f-]{36}\/[0-9a-f-]{36}\/[0-9a-f-]{36})\/original\.(gif|mp4|webm)$/i
  )
  if (uploadPath) {
    const expectedPoster =
      row.media_kind === "image" ? null : `${uploadPath[1]}/poster.webm`
    const isAlreadyStoredCorrectly =
      (row.media_kind === "image" &&
        row.mime_type === "video/webm" &&
        uploadPath[2].toLowerCase() === "webm") ||
      (row.media_kind === "gif" &&
        row.mime_type === "image/gif" &&
        uploadPath[2].toLowerCase() === "gif") ||
      (row.media_kind === "video" &&
        ((row.mime_type === "video/mp4" &&
          uploadPath[2].toLowerCase() === "mp4") ||
          (row.mime_type === "video/webm" &&
            uploadPath[2].toLowerCase() === "webm")))

    if (isAlreadyStoredCorrectly && row.poster_path === expectedPoster)
      return "skipped"
  }

  const expectedPosterPath =
    row.media_kind === "image"
      ? null
      : `media-webm/${row.id}/poster.webm`
  const finalPath = `media-webm/${row.id}/original.webm`
  if (
    row.mime_type === "video/webm" &&
    row.path === finalPath &&
    row.name.toLowerCase().endsWith(".webm") &&
    row.poster_path === expectedPosterPath
  ) {
    return "skipped"
  }

  const download = await client.storage.from(bucket).download(row.path)
  if (download.error || !download.data)
    throw new Error("não foi possível ler o arquivo original")
  const source = Buffer.from(await download.data.arrayBuffer())
  if (!source.length) throw new Error("arquivo original vazio")
  const sourceDigest = sha256(source)
  const converted = await convertCatalogMediaToWebm(source, row.mime_type)
  const posterPath = converted.thumbnail
    ? `media-webm/${row.id}/poster.webm`
    : null

  await uploadVerified(finalPath, converted.media, sourceDigest)
  if (converted.thumbnail) {
    await uploadVerified(posterPath, converted.thumbnail, sourceDigest)
  }

  const updated = await client
    .from("catalog_media")
    .update({
      path: finalPath,
      poster_path: posterPath,
      name: webmFilename(row.name),
      size: converted.media.size,
      mime_type: "video/webm",
      media_kind: converted.kind,
    })
    .eq("id", row.id)
    .eq("path", row.path)
    .select("id")

  if (updated.error) throw new Error("falha ao atualizar o registro de mídia")
  if (!updated.data?.length) {
    const current = await client
      .from("catalog_media")
      .select("path")
      .eq("id", row.id)
      .maybeSingle()
    if (current.error) throw new Error("falha ao conferir atualização concorrente")
    if (!current.data) {
      const unusedPaths = [finalPath, posterPath].filter(Boolean)
      await client
        .from("catalog_verified_uploads")
        .delete()
        .in("path", unusedPaths)
      await client.storage.from(bucket).remove(unusedPaths)
      return "removed"
    }
    if (current.data.path !== finalPath)
      throw new Error("o registro mudou durante a conversão")
  }

  const oldPaths = [row.path, row.poster_path].filter(
    (path) => path && path !== finalPath && path !== posterPath
  )
  if (oldPaths.length) {
    const receipts = await client
      .from("catalog_verified_uploads")
      .delete()
      .in("path", oldPaths)
    const removed = await client.storage.from(bucket).remove(oldPaths)
    if (receipts.error || removed.error) return "migrated-with-cleanup-pending"
  }
  return "migrated"
}

const totals = {
  migrated: 0,
  "migrated-with-cleanup-pending": 0,
  skipped: 0,
  removed: 0,
  failed: 0,
}

let afterId = ""
for (;;) {
  let query = client
    .from("catalog_media")
    .select("id,path,poster_path,name,size,mime_type,media_kind")
    .order("id")
    .limit(pageSize)
  if (afterId) query = query.gt("id", afterId)
  const result = await query
  if (result.error) throw new Error("falha ao listar as mídias do catálogo")
  if (!result.data?.length) break
  afterId = result.data[result.data.length - 1].id

  for (const row of result.data) {
    try {
      const outcome = await migrate(row)
      totals[outcome] += 1
      console.log(`${outcome}: ${row.id}`)
    } catch (error) {
      totals.failed += 1
      const message = error instanceof Error ? error.message : "erro desconhecido"
      console.error(`failed: ${row.id} — ${message}`)
    }
  }
}

console.log("Resumo WebM:", JSON.stringify(totals))
if (totals.failed) process.exitCode = 1
