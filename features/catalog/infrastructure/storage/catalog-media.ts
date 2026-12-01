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
  catalogRequest,
  catalogRpc,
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
  const db = await catalogAdmin({
    route: "/api/catalog/upload",
    operation: "upload_catalog_media",
    action: "upload",
    entity: "exercise",
  })
  const input = catalogUploadSchema.parse(await jsonBody(request))
  const uploadDiagnosticContext = {
    route: "/api/catalog/upload",
    action: "upload",
    phase: input.stage,
    operation: "upload_catalog_media",
    entity: "exercise",
    operationId: input.operationId,
  }
  const entry = (await catalogRpc(db, "catalog_command", {
    ...input,
    action: "upload",
  }, { route: "/api/catalog/upload", entity: "exercise" })) as {
    path: string
    name: string
    size: number
    mimeType: string
    digest: string
    poster?: { name: string; size: number; mimeType: string; digest: string } | null
  }
  const metadata = input.kind === "source" ? entry : entry.poster
  if (!metadata) throw new CatalogError("Esta mídia não possui uma miniatura.", "validation")
  const service = catalogStorageService(uploadDiagnosticContext)
  const stagingPath = `${entry.path}/${input.kind}`
  const finalPath = input.kind === "source"
    ? `${entry.path}/original.${extensionFor(entry.mimeType)}`
    : `${entry.path}/poster.jpg`
  const staging = service.storage.from(catalogMediaStagingBucket)
  const storage = service.storage.from(bucket)

  if (input.stage === "authorize") {
    const existsStartedAt = Date.now()
    let exists: Awaited<ReturnType<typeof staging.exists>>
    try {
      exists = await staging.exists(stagingPath)
    } catch (error) {
      throw catalogUnavailableAt("storage.staging.exists.throw", error, {
        ...uploadDiagnosticContext,
        durationMs: Date.now() - existsStartedAt,
      })
    }
    if (exists.error) {
      const code = "code" in exists.error ? exists.error.code : undefined
      const missing = exists.data === false
        && (code === "NoSuchKey" || (code === undefined && exists.error.status === 404))
      if (!missing)
        throw catalogUnavailableAt("storage.staging.exists", exists.error, {
          ...uploadDiagnosticContext,
          durationMs: Date.now() - existsStartedAt,
        })
    }
    let environment: ReturnType<typeof getSupabaseEnvironment>
    try {
      environment = getSupabaseEnvironment()
    } catch (error) {
      throw catalogUnavailableAt("upload.configuration", error, uploadDiagnosticContext)
    }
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
    const granted = await catalogRequest(
      "storage.staging.create_signed_upload_url",
      () => staging.createSignedUploadUrl(stagingPath, { upsert: false }),
      uploadDiagnosticContext
    )
    if (!granted)
      throw catalogUnavailableAt(
        "storage.staging.create_signed_upload_url.response_shape",
        new Error("Storage returned no upload authorization data."),
        uploadDiagnosticContext
      )
    return {
      uploadEndpoint,
      objectName: stagingPath,
      signedUrl: granted.signedUrl,
      token: granted.token,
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
    const infoStartedAt = Date.now()
    let object: Awaited<ReturnType<typeof storage.info>>
    try {
      object = await storage.info(finalPath)
    } catch (error) {
      throw catalogUnavailableAt("storage.catalog_media.info.throw", error, {
        ...uploadDiagnosticContext,
        durationMs: Date.now() - infoStartedAt,
      })
    }
    if (object.error) {
      const code = "code" in object.error ? object.error.code : undefined
      const missing =
        code === "NotFound" ||
        object.error.status === 404 ||
        (code === "NoSuchKey" && object.error.status === 400)
      if (missing) return false
      throw catalogUnavailableAt("storage.catalog_media.info", object.error, {
        ...uploadDiagnosticContext,
        durationMs: Date.now() - infoStartedAt,
      })
    }
    if (!object.data || object.data.contentType !== mimeType || !object.data.id)
      return false
    const verified = await catalogRequest(
      "postgrest.catalog_verified_uploads.select",
      () => service.from("catalog_verified_uploads")
        .select("object_id,digest,source_digest")
        .eq("path", finalPath)
        .maybeSingle(),
      uploadDiagnosticContext
    )
    return verified !== null && verified !== undefined
      && verified.object_id === object.data.id
      && verified.digest === expectedDigest
      && verified.source_digest === sourceDigest
      && (object.data.size ?? Infinity) === expectedSize
  }

  if (await ready()) {
    try {
      await catalogRequest(
        "storage.staging.remove",
        () => staging.remove([stagingPath]),
        uploadDiagnosticContext
      )
    } catch {
      // The uploaded object is already verified; report cleanup failures separately.
    }
    return { verified: true, kind: input.kind }
  }

  const info = await catalogRequest(
    "storage.staging.info",
    () => staging.info(stagingPath),
    uploadDiagnosticContext
  )
  if (!info)
    throw catalogUnavailableAt(
      "storage.staging.info.response_shape",
      new Error("Storage returned no staging object metadata."),
      uploadDiagnosticContext
    )
  if (info.size !== expectedSize || info.contentType !== mimeType) throw invalid()
  const signed = await catalogRequest(
    "storage.staging.create_signed_url",
    () => staging.createSignedUrl(stagingPath, 60),
    uploadDiagnosticContext
  )
  if (!signed)
    throw catalogUnavailableAt(
      "storage.staging.create_signed_url.response_shape",
      new Error("Storage returned no staging download URL."),
      uploadDiagnosticContext
    )
  let download: Response
  const downloadStartedAt = Date.now()
  try {
    download = await fetch(signed.signedUrl, { cache: "no-store" })
  } catch (error) {
    throw catalogUnavailableAt("storage.staging.download.throw", error, {
      ...uploadDiagnosticContext,
      durationMs: Date.now() - downloadStartedAt,
    })
  }
  if (!download.ok || !download.body)
    throw catalogUnavailableAt(
      "storage.staging.download",
      { status: download.status },
      {
        ...uploadDiagnosticContext,
        durationMs: Date.now() - downloadStartedAt,
      }
    )

  let downloadBytes: ArrayBuffer
  const downloadBodyStartedAt = Date.now()
  try {
    downloadBytes = await download.arrayBuffer()
  } catch (error) {
    throw catalogUnavailableAt("storage.staging.download_body.throw", error, {
      ...uploadDiagnosticContext,
      durationMs: Date.now() - downloadBodyStartedAt,
    })
  }
  const bytes = Buffer.from(downloadBytes)
  const digest = createHash("sha256").update(bytes).digest("hex")
  if (bytes.length !== expectedSize || digest !== expectedDigest || !matchesFormat(bytes.subarray(0, 4096), mimeType))
    throw invalid()
  const limit = input.kind === "poster"
    ? maxThumbnailBytes
    : mimeType.startsWith("video/") ? mediaLimits.video : mediaLimits.image
  if (bytes.length > limit) throw invalid("O arquivo excede o tamanho máximo permitido.")

  await catalogRequest(
    "storage.catalog_media.upload",
    () => storage.upload(finalPath, bytes, { contentType: mimeType, upsert: true }),
    uploadDiagnosticContext
  )
  const finalInfo = await catalogRequest(
    "storage.catalog_media.info",
    () => storage.info(finalPath),
    uploadDiagnosticContext
  )
  if (!finalInfo || finalInfo.contentType !== mimeType || finalInfo.size !== expectedSize || !finalInfo.id)
    throw catalogUnavailableAt(
      "storage.catalog_media.info_mismatch",
      new Error("Uploaded object metadata does not match its expected content type, size, or id."),
      uploadDiagnosticContext
    )
  await catalogRequest(
    "postgrest.catalog_verified_uploads.upsert",
    () => service.from("catalog_verified_uploads").upsert({
      path: finalPath,
      object_id: finalInfo.id,
      digest,
      source_digest: sourceDigest,
    }),
    uploadDiagnosticContext
  )
  try {
    await catalogRequest(
      "storage.staging.remove",
      () => staging.remove([stagingPath]),
      uploadDiagnosticContext
    )
  } catch {
    // The final object and its verification receipt are already committed.
  }
  return { verified: true, kind: input.kind }
}

export async function catalogMedia(request: Request) {
  const db = await catalogAdmin({
    route: "/api/catalog/media",
    operation: "read_catalog_media",
    action: "read",
    entity: "media",
  })
  const params = new URL(request.url).searchParams
  const id = z.uuid().parse(params.get("id"))
  const download = params.get("download") === "1"
  const path = await catalogRpc(db, "catalog_read", {
    action: "media",
    id,
    poster: download ? null : params.get("poster"),
  }, { route: "/api/catalog/media", entity: "media" })
  const result = await catalogRequest(
    "storage.catalog_media.create_signed_url",
    () => db.storage.from(bucket).createSignedUrl(path, 300),
    {
      route: "/api/catalog/media",
      operation: "read_catalog_media",
      action: "read",
      entity: "media",
    }
  )
  if (!result)
    throw catalogUnavailableAt(
      "storage.catalog_media.create_signed_url.response_shape",
      new Error("Storage returned no signed URL data."),
      {
        route: "/api/catalog/media",
        operation: "read_catalog_media",
        action: "read",
        entity: "media",
      }
    )
  if (download) {
    const rawName = params.get("filename") ?? ""
    const filename = Array.from(rawName.replace(/[\u0000-\u001f\u007f-\u009f/\\:*?"<>|]/g, "_").trim())
      .slice(0, 255).join("") || "arquivo"
    const url = new URL(result.signedUrl)
    url.searchParams.set("download", filename)
    return Response.json({ url: url.toString() }, {
      headers: { ...privateHeaders, "Referrer-Policy": "no-referrer" },
    })
  }
  return new Response(null, {
    status: 307,
    headers: {
      ...privateHeaders,
      Location: result.signedUrl,
      "Referrer-Policy": "no-referrer",
    },
  })
}
