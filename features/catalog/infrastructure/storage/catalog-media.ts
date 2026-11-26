import "server-only"

import { createHash } from "node:crypto"
import { createClient } from "@supabase/supabase-js"
import { z } from "zod"
import { getSupabaseEnvironment } from "@/infrastructure/supabase/config"
import { CatalogError } from "@/features/catalog/application/errors"
import {
  catalogWebmMimeType,
  maxThumbnailBytes,
  mediaLimits,
} from "@/features/catalog/config/media"
import {
  catalogMediaBucket,
  catalogMediaStagingBucket,
} from "@/features/catalog/config/storage"
import { catalogUploadSchema } from "@/features/catalog/validation/schema"
import { convertCatalogMediaToWebm } from "../media/webm-converter.mjs"
import {
  catalogAdmin,
  catalogRpc,
  catalogUnavailable,
  catalogUnavailableAt,
} from "../supabase/catalog-admin"
import { jsonBody, privateHeaders } from "../http/catalog-http"

const bucket = catalogMediaBucket

function storageService() {
  const secret =
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  if (!secret) throw catalogUnavailableAt("storage_configuration")
  return createClient(getSupabaseEnvironment().url, secret, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  })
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
      return (
        bytes.toString("ascii", 0, 4) === "RIFF" &&
        bytes.toString("ascii", 8, 12) === "WEBP"
      )
    case "video/mp4":
      return bytes.length >= 16 && bytes.toString("ascii", 4, 8) === "ftyp"
    case "video/webm":
      return (
        bytes.subarray(0, 4).equals(Buffer.from("1a45dfa3", "hex")) &&
        bytes.subarray(0, 4096).includes(Buffer.from("webm"))
      )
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
  })) as { path: string; digest: string; size: number; mimeType: string }
  const service = storageService()
  const sourcePath = entry.path + "/source"
  const mediaPath = entry.path + "/original.webm"
  const thumbnailPath = entry.path + "/poster.webm"
  const staging = service.storage.from(catalogMediaStagingBucket)
  const storage = service.storage.from(bucket)
  if (input.stage === "authorize") {
    let exists: Awaited<ReturnType<typeof staging.exists>>
    try {
      exists = await staging.exists(sourcePath)
    } catch (error) {
      throw catalogUnavailableAt("upload_exists", error)
    }
    if (exists.error) {
      const code = "code" in exists.error ? exists.error.code : undefined
      const missing =
        exists.data === false &&
        (code === "NoSuchKey" ||
          (code === undefined && exists.error.status === 404))
      if (!missing) throw catalogUnavailableAt("upload_exists", exists.error)
    }
    const environment = getSupabaseEnvironment()
    const endpoint = new URL(environment.url)
    if (/^[a-z0-9-]+\.supabase\.co$/i.test(endpoint.hostname)) {
      endpoint.hostname = endpoint.hostname.replace(
        /\.supabase\.co$/i,
        ".storage.supabase.co"
      )
    }
    const uploadEndpoint = new URL(
      "/storage/v1/upload/resumable",
      endpoint
    ).toString()
    if (exists.data)
      return {
        uploadEndpoint,
        objectName: sourcePath,
        signedUrl: null,
        token: null,
        apiKey: environment.publishableKey,
        exists: true,
      }
    const granted = await staging.createSignedUploadUrl(sourcePath, {
      upsert: false,
    })
    if (granted.error)
      throw catalogUnavailableAt("upload_authorize", granted.error)
    return {
      uploadEndpoint,
      objectName: sourcePath,
      signedUrl: granted.data.signedUrl,
      token: granted.data.token,
      apiKey: environment.publishableKey,
      exists: false,
    }
  }
  const invalid = (message = "Confira o formato e o tamanho do arquivo.") =>
    new CatalogError(
      "O conteúdo recebido não corresponde ao arquivo.",
      "validation",
      [
        {
          clientId: input.clientId,
          field: "media",
          message,
        },
      ]
    )
  const info = await staging.info(sourcePath)
  if (info.error) throw catalogUnavailableAt("upload_source_info", info.error)
  if (
    (info.data.size !== undefined && info.data.size > entry.size) ||
    (info.data.contentType && info.data.contentType !== entry.mimeType)
  )
    throw invalid()
  const ready = async (path: string, sizeLimit: number) => {
    const object = await storage.info(path)
    if (object.error || object.data.contentType !== catalogWebmMimeType) return false
    const receipt = await service
      .from("catalog_verified_uploads")
      .select("object_id,source_digest")
      .eq("path", path)
      .maybeSingle()
    return (
      !receipt.error &&
      receipt.data?.object_id === object.data.id &&
      receipt.data?.source_digest === entry.digest &&
      (object.data.size ?? Infinity) <= sizeLimit
    )
  }
  const needsThumbnail =
    entry.mimeType === "image/gif" || entry.mimeType.startsWith("video/")
  const mediaReady = await ready(mediaPath, mediaLimits.video)
  const thumbnailReady = needsThumbnail
    ? await ready(thumbnailPath, maxThumbnailBytes)
    : true
  if (mediaReady && thumbnailReady) {
    await staging.remove([sourcePath])
    return { verified: true, converted: true }
  }

  const signed = await staging.createSignedUrl(sourcePath, 60)
  if (signed.error)
    throw catalogUnavailableAt("upload_source_sign_download", signed.error)
  let download: Response
  try {
    download = await fetch(signed.data.signedUrl, { cache: "no-store" })
  } catch (error) {
    throw catalogUnavailableAt("upload_source_download", error)
  }
  if (!download.ok || !download.body)
    throw catalogUnavailableAt("upload_source_download", {
      status: download.status,
    })
  const source = Buffer.from(await download.arrayBuffer())
  if (
    source.length !== entry.size ||
    createHash("sha256").update(source).digest("hex") !== entry.digest ||
    !matchesFormat(source.subarray(0, 4096), entry.mimeType)
  )
    throw invalid()

  let converted: Awaited<ReturnType<typeof convertCatalogMediaToWebm>>
  try {
    converted = await convertCatalogMediaToWebm(source, entry.mimeType)
  } catch (error) {
    const code =
      typeof error === "object" && error !== null && "code" in error
        ? String(error.code)
        : "FFMPEG_FAILURE"
    if (code === "FFMPEG_UNAVAILABLE")
      throw catalogUnavailableAt("media_encoder", error)
    throw invalid(
      code === "MEDIA_TOO_LARGE"
        ? "A mídia convertida excedeu 50 MiB. Reduza o arquivo e tente novamente."
        : code === "THUMBNAIL_TOO_LARGE"
          ? "A prévia WebM excedeu o limite. Escolha um arquivo mais curto."
          : "Não foi possível converter esta mídia para WebM. Confira o arquivo e tente novamente."
    )
  }

  const saveOutput = async (
    path: string,
    output: { bytes: Buffer; size: number; digest: string }
  ) => {
    if (!matchesFormat(output.bytes.subarray(0, 4096), catalogWebmMimeType))
      throw invalid("A conversão gerou um arquivo WebM inválido.")
    const uploaded = await storage.upload(path, output.bytes, {
      contentType: catalogWebmMimeType,
      upsert: true,
    })
    if (uploaded.error) throw catalogUnavailableAt("upload_output", uploaded.error)
    const outputInfo = await storage.info(path)
    if (
      outputInfo.error ||
      outputInfo.data.contentType !== catalogWebmMimeType ||
      outputInfo.data.size !== output.size
    )
      throw catalogUnavailableAt("upload_output_info", outputInfo.error)
    const receipt = await service.from("catalog_verified_uploads").upsert({
      path,
      object_id: outputInfo.data.id,
      digest: output.digest,
      source_digest: entry.digest,
    })
    if (receipt.error)
      throw catalogUnavailableAt("upload_output_receipt", receipt.error)
  }

  await saveOutput(mediaPath, converted.media)
  if (converted.thumbnail) await saveOutput(thumbnailPath, converted.thumbnail)
  else {
    await storage.remove([thumbnailPath])
    await service
      .from("catalog_verified_uploads")
      .delete()
      .eq("path", thumbnailPath)
  }
  await staging.remove([sourcePath])
  return { verified: true, converted: true, kind: converted.kind }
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
    const filename =
      Array.from(
        rawName.replace(/[\u0000-\u001f\u007f-\u009f/\\:*?"<>|]/g, "_").trim()
      )
        .slice(0, 255)
        .join("") || "arquivo"
    const url = new URL(result.data.signedUrl)
    url.searchParams.set("download", filename)
    return Response.json(
      { url: url.toString() },
      { headers: { ...privateHeaders, "Referrer-Policy": "no-referrer" } }
    )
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

export async function cleanupCatalog(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get("authorization") !== "Bearer " + secret)
    throw new CatalogError("Acesso negado.", "forbidden")
  const service = storageService()
  const candidates = await service.rpc("catalog_cleanup_candidates")
  if (candidates.error) throw catalogUnavailable()
  const paths = (candidates.data as { path: string }[]).map((row) => row.path)
  if (paths.length) {
    const removed = await service.storage.from(bucket).remove(paths)
    if (removed.error) throw catalogUnavailable()
    const receipts = await service
      .from("catalog_verified_uploads")
      .delete()
      .in("path", paths)
    if (receipts.error) throw catalogUnavailable()
  }
  const stagingCandidates = await service.rpc(
    "catalog_staging_cleanup_candidates"
  )
  if (stagingCandidates.error) throw catalogUnavailable()
  const stagingPaths = (stagingCandidates.data as { path: string }[]).map(
    (row) => row.path
  )
  if (stagingPaths.length) {
    const removed = await service.storage
      .from(catalogMediaStagingBucket)
      .remove(stagingPaths)
    if (removed.error) throw catalogUnavailable()
  }
  return { removed: paths.length + stagingPaths.length }
}
