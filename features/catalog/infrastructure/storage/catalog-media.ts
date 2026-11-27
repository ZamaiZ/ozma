import "server-only"

import { createHash } from "node:crypto"
import { z } from "zod"
import { getSupabaseEnvironment } from "@/infrastructure/supabase/config"
import { CatalogError } from "@/features/catalog/application/errors"
import {
  catalogMimeTypes,
  maxThumbnailBytes,
  mediaLimits,
} from "@/features/catalog/config/media"
import {
  catalogMediaBucket,
  catalogMediaStagingBucket,
} from "@/features/catalog/config/storage"
import { catalogUploadSchema } from "@/features/catalog/validation/schema"
import {
  catalogAdmin,
  catalogRpc,
  catalogUnavailable,
  catalogUnavailableAt,
} from "../supabase/catalog-admin"
import { jsonBody, privateHeaders } from "../http/catalog-http"
import { catalogStorageService } from "./catalog-storage-client"

const bucket = catalogMediaBucket

function extensionFor(mimeType: string) {
  switch (mimeType) {
    case "image/jpeg": return "jpg"
    case "image/png": return "png"
    case "image/webp": return "webp"
    case "image/gif": return "gif"
    case "video/mp4": return "mp4"
    case "video/webm": return "webm"
    default: return null
  }
}

function matchesFormat(bytes: Buffer, mime: string) {
  switch (mime) {
    case "image/jpeg":
      return bytes.subarray(0, 3).equals(Buffer.from([255, 216, 255]))
    case "image/png":
      return bytes.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex"))
    case "image/gif":
      return ["GIF87a", "GIF89a"].includes(bytes.toString("ascii", 0, 6))
    case "image/webp":
      return bytes.toString("ascii", 0, 4) === "RIFF"
        && bytes.toString("ascii", 8, 12) === "WEBP"
    case "video/mp4":
      return bytes.length >= 16 && bytes.toString("ascii", 4, 8) === "ftyp"
    case "video/webm":
      return bytes.subarray(0, 4).equals(Buffer.from("1a45dfa3", "hex"))
        && bytes.subarray(0, 4096).includes(Buffer.from("webm"))
    default:
      return false
  }
}

export async function catalogUpload(request: Request) {
  const db = await catalogAdmin()
  const input = catalogUploadSchema.parse(await jsonBody(request))
  const entry = (await catalogRpc(db, "catalog_command", {
    ...input,
    action: "upload",
  })) as {
    path: string
    name: string
    size: number
    mimeType: string
    digest: string
    poster?: { name: string; size: number; mimeType: string; digest: string } | null
  }
  const metadata = input.kind === "source" ? entry : entry.poster
  if (!metadata) throw new CatalogError("Esta mídia não possui uma miniatura.", "validation")
  const service = catalogStorageService()
  const stagingPath = `${entry.path}/${input.kind}`
  const finalPath = input.kind === "source"
    ? `${entry.path}/original.${extensionFor(entry.mimeType)}`
    : `${entry.path}/poster.jpg`
  const staging = service.storage.from(catalogMediaStagingBucket)
  const storage = service.storage.from(bucket)

  if (input.stage === "authorize") {
    let exists: Awaited<ReturnType<typeof staging.exists>>
    try {
      exists = await staging.exists(stagingPath)
    } catch (error) {
      throw catalogUnavailableAt("upload_exists", error)
    }
    if (exists.error) {
      const code = "code" in exists.error ? exists.error.code : undefined
      const missing = exists.data === false
        && (code === "NoSuchKey" || (code === undefined && exists.error.status === 404))
      if (!missing) throw catalogUnavailableAt("upload_exists", exists.error)
    }
    const environment = getSupabaseEnvironment()
    const endpoint = new URL(environment.url)
    if (/^[a-z0-9-]+\.supabase\.co$/i.test(endpoint.hostname))
      endpoint.hostname = endpoint.hostname.replace(/\.supabase\.co$/i, ".storage.supabase.co")
    const uploadEndpoint = new URL("/storage/v1/upload/resumable", endpoint).toString()
    if (exists.data) return {
      uploadEndpoint,
      objectName: stagingPath,
      signedUrl: null,
      token: null,
      apiKey: environment.publishableKey,
      exists: true,
    }
    const granted = await staging.createSignedUploadUrl(stagingPath, { upsert: false })
    if (granted.error) throw catalogUnavailableAt("upload_authorize", granted.error)
    return {
      uploadEndpoint,
      objectName: stagingPath,
      signedUrl: granted.data.signedUrl,
      token: granted.data.token,
      apiKey: environment.publishableKey,
      exists: false,
    }
  }

  const invalid = (message = "Confira o formato e o tamanho do arquivo.") =>
    new CatalogError("O conteúdo recebido não corresponde ao arquivo.", "validation", [
      { clientId: input.clientId, field: "media", message },
    ])
  const sourceDigest = entry.digest
  const expectedDigest = metadata.digest
  const expectedSize = metadata.size
  const mimeType = metadata.mimeType
  if (!catalogMimeTypes.includes(entry.mimeType) || !extensionFor(entry.mimeType))
    throw invalid()

  const ready = async () => {
    const object = await storage.info(finalPath)
    if (object.error || object.data.contentType !== mimeType || !object.data.id) return false
    const receipt = await service.from("catalog_verified_uploads")
      .select("object_id,digest,source_digest")
      .eq("path", finalPath)
      .maybeSingle()
    const verified = receipt.data
    return !receipt.error && verified !== null && verified !== undefined
      && verified.object_id === object.data.id
      && verified.digest === expectedDigest
      && verified.source_digest === sourceDigest
      && (object.data.size ?? Infinity) === expectedSize
  }

  if (await ready()) {
    await staging.remove([stagingPath])
    return { verified: true, kind: input.kind }
  }

  const info = await staging.info(stagingPath)
  if (info.error) throw catalogUnavailableAt(`upload_${input.kind}_info`, info.error)
  if (info.data.size !== expectedSize || info.data.contentType !== mimeType) throw invalid()
  const signed = await staging.createSignedUrl(stagingPath, 60)
  if (signed.error) throw catalogUnavailableAt(`upload_${input.kind}_sign_download`, signed.error)
  let download: Response
  try {
    download = await fetch(signed.data.signedUrl, { cache: "no-store" })
  } catch (error) {
    throw catalogUnavailableAt(`upload_${input.kind}_download`, error)
  }
  if (!download.ok || !download.body)
    throw catalogUnavailableAt(`upload_${input.kind}_download`, { status: download.status })

  const bytes = Buffer.from(await download.arrayBuffer())
  const digest = createHash("sha256").update(bytes).digest("hex")
  if (bytes.length !== expectedSize || digest !== expectedDigest || !matchesFormat(bytes.subarray(0, 4096), mimeType))
    throw invalid()
  const limit = input.kind === "poster"
    ? maxThumbnailBytes
    : mimeType.startsWith("video/") ? mediaLimits.video : mediaLimits.image
  if (bytes.length > limit) throw invalid("O arquivo excede o tamanho máximo permitido.")

  const uploaded = await storage.upload(finalPath, bytes, {
    contentType: mimeType,
    upsert: true,
  })
  if (uploaded.error) throw catalogUnavailableAt("upload_original", uploaded.error)
  const finalInfo = await storage.info(finalPath)
  if (finalInfo.error || finalInfo.data.contentType !== mimeType
    || finalInfo.data.size !== expectedSize || !finalInfo.data.id)
    throw catalogUnavailableAt("upload_original_info", finalInfo.error)
  const receipt = await service.from("catalog_verified_uploads").upsert({
    path: finalPath,
    object_id: finalInfo.data.id,
    digest,
    source_digest: sourceDigest,
  })
  if (receipt.error) throw catalogUnavailableAt("upload_original_receipt", receipt.error)
  await staging.remove([stagingPath])
  return { verified: true, kind: input.kind }
}

export async function catalogMedia(request: Request) {
  const db = await catalogAdmin()
  const params = new URL(request.url).searchParams
  const id = z.uuid().parse(params.get("id"))
  const download = params.get("download") === "1"
  const path = await catalogRpc(db, "catalog_read", {
    action: "media",
    id,
    poster: download ? null : params.get("poster"),
  })
  const result = await db.storage.from(bucket).createSignedUrl(path, 300)
  if (result.error) throw catalogUnavailable()
  if (download) {
    const rawName = params.get("filename") ?? ""
    const filename = Array.from(rawName.replace(/[\u0000-\u001f\u007f-\u009f/\\:*?"<>|]/g, "_").trim())
      .slice(0, 255).join("") || "arquivo"
    const url = new URL(result.data.signedUrl)
    url.searchParams.set("download", filename)
    return Response.json({ url: url.toString() }, {
      headers: { ...privateHeaders, "Referrer-Policy": "no-referrer" },
    })
  }
  return new Response(null, {
    status: 307,
    headers: {
      ...privateHeaders,
      Location: result.data.signedUrl,
      "Referrer-Policy": "no-referrer",
    },
  })
}
