"use client"

import { Upload } from "tus-js-client"
import { CatalogError } from "@/features/catalog/application/errors"
import type {
  CatalogSaveInput,
  CatalogSaveResult,
  CatalogUploadProgress,
} from "@/features/catalog/application/contracts/catalog-write"
import {
  catalogMimeTypes,
  mediaLimits,
  uploadChunkBytes,
} from "@/features/catalog/config/media"
import { catalogMediaStagingBucket } from "@/features/catalog/config/storage"
import { command, request } from "./catalog-request"

export async function saveCatalog(
  input: CatalogSaveInput,
  files: Record<string, File> = {},
  onProgress?: (clientId: string, progress: CatalogUploadProgress) => void
) {
  const uploads: {
    clientId: string
    name: string
    size: number
    mimeType: string
    digest: string
  }[] = []
  let total = 0
  if (!input.items.length || input.items.length > mediaLimits.items)
    throw new CatalogError("Use de 1 a 25 registros por lote.", "validation")
  for (const item of input.items.filter(
    (entry) => entry.mediaIntent === "replace"
  )) {
    const file = files[item.clientId]
    if (
      !file ||
      !file.size ||
      !catalogMimeTypes.includes(file.type) ||
      file.size >
        (file.type.startsWith("video/") ? mediaLimits.video : mediaLimits.image)
    ) {
      throw new CatalogError("Arquivo inválido.", "validation", [
        {
          clientId: item.clientId,
          field: "media",
          message: "Confira o formato e o tamanho do arquivo.",
        },
      ])
    }
    total += file.size
    if (total > mediaLimits.total)
      throw new CatalogError("O lote excede 250 MiB.", "validation")
    const hash = await crypto.subtle.digest("SHA-256", await file.arrayBuffer())
    uploads.push({
      clientId: item.clientId,
      name: file.name,
      size: file.size,
      mimeType: file.type,
      digest: Array.from(new Uint8Array(hash), (b) =>
        b.toString(16).padStart(2, "0")
      ).join(""),
    })
  }
  const prepared = await command<{ result: CatalogSaveResult | null }>(
    "prepare",
    { ...input, uploads }
  )
  if (prepared.result) return prepared.result
  const queue = [...uploads]
  let stopped = false
  async function worker() {
    while (!stopped) {
      const entry = queue.shift()
      if (!entry) return
      const file = files[entry.clientId]
      const track = (progress: number | "converting") =>
        onProgress?.(
          entry.clientId,
          typeof progress === "number" ? Math.round(progress * 100) : progress
        )
      const sendSource = async (file: File) => {
        const kind = "source" as const
        const descriptor = {
          operationId: input.operationId,
          clientId: entry.clientId,
          kind,
        }
        const authorization = await request<{
          uploadEndpoint: string
          objectName: string
          signedUrl: string | null
          token: string | null
          apiKey: string
          exists: boolean
        }>("/api/catalog/upload", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...descriptor, stage: "authorize" }),
        })
        if (!authorization.exists && file.size > 6 * 1024 ** 2) {
          if (!authorization.token)
            throw new CatalogError(
              "Não foi possível autorizar o envio da mídia.",
              "upload"
            )
          const upload = new Upload(file, {
            endpoint: authorization.uploadEndpoint,
            headers: {
              apikey: authorization.apiKey,
              "x-signature": authorization.token,
              "x-upsert": "false",
            },
            metadata: {
              bucketName: catalogMediaStagingBucket,
              objectName: authorization.objectName,
              contentType: file.type,
            },
            chunkSize: uploadChunkBytes,
            retryDelays: [0, 3000, 5000, 10000, 20000],
            uploadDataDuringCreation: true,
            removeFingerprintOnSuccess: true,
            fingerprint: async () =>
              [
                "ozma-catalog",
                input.operationId,
                entry.clientId,
                kind,
                file.size,
                entry.digest,
              ].join(":"),
            onProgress: (uploaded, total) =>
              track(total ? (uploaded / total) * 0.85 : 0),
          })
          const previous = await upload.findPreviousUploads()
          if (previous.length) upload.resumeFromPreviousUpload(previous[0])
          await new Promise<void>((resolve, reject) => {
            upload.options.onSuccess = () => resolve()
            upload.options.onError = reject
            upload.start()
          })
        } else if (!authorization.exists) {
          if (!authorization.signedUrl)
            throw new CatalogError(
              "Não foi possível autorizar o envio da mídia.",
              "upload"
            )
          const uploaded = await fetch(authorization.signedUrl, {
            method: "PUT",
            headers: {
              apikey: authorization.apiKey,
              "Content-Type": file.type,
              "x-upsert": "false",
            },
            body: file,
          })
          if (!uploaded.ok)
            throw new CatalogError(
              "Falha ao enviar mídia. Tente novamente.",
              "upload"
            )
        }
        track("converting")
        await request("/api/catalog/upload", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...descriptor, stage: "verify" }),
        })
      }
      try {
        await sendSource(file)
        track(1)
      } catch (error) {
        stopped = true
        throw error
      }
    }
  }
  const results = await Promise.allSettled([worker(), worker()])
  for (const result of results)
    if (result.status === "rejected") throw result.reason
  return command<CatalogSaveResult>("commit", {
    operationId: input.operationId,
  })
}
