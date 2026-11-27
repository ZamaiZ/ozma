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
  catalogThumbnailMimeType,
  maxThumbnailBytes,
  mediaLimits,
  uploadChunkBytes,
} from "@/features/catalog/config/media"
import { catalogMediaStagingBucket } from "@/features/catalog/config/storage"
import { command, request } from "./catalog-request"

export async function saveCatalog(
  input: CatalogSaveInput,
  files: Record<string, { source: File; poster: File | null }> = {},
  onProgress?: (clientId: string, progress: CatalogUploadProgress) => void
) {
  const uploads: {
    clientId: string
    name: string
    size: number
    mimeType: string
    digest: string
    poster: { name: string; size: number; mimeType: string; digest: string } | null
  }[] = []
  let total = 0
  if (!input.items.length || input.items.length > mediaLimits.items)
    throw new CatalogError("Use de 1 a 25 registros por lote.", "validation")
  for (const item of input.items.filter(
    (entry) => entry.mediaIntent === "replace"
  )) {
    const selected = files[item.clientId]
    const file = selected?.source
    const poster = selected?.poster ?? null
    const needsPoster = Boolean(file && (file.type === "image/gif" || file.type.startsWith("video/")))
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
    if (needsPoster !== Boolean(poster)
      || (poster && (poster.type !== catalogThumbnailMimeType || !poster.size || poster.size > maxThumbnailBytes))) {
      throw new CatalogError("A miniatura não corresponde à mídia selecionada.", "validation", [
        {
          clientId: item.clientId,
          field: "media",
          message: "Selecione novamente o GIF ou vídeo para gerar sua miniatura.",
        },
      ])
    }
    total += file.size + (poster?.size ?? 0)
    if (total > mediaLimits.total)
      throw new CatalogError("O lote excede 250 MiB.", "validation")
    const digest = async (value: File) => {
      const hash = await crypto.subtle.digest("SHA-256", await value.arrayBuffer())
      return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("")
    }
    uploads.push({
      clientId: item.clientId,
      name: file.name,
      size: file.size,
      mimeType: file.type,
      digest: await digest(file),
      poster: poster ? {
        name: poster.name,
        size: poster.size,
        mimeType: poster.type,
        digest: await digest(poster),
      } : null,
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
      const selected = files[entry.clientId]
      if (!selected) {
        stopped = true
        throw new CatalogError("Arquivo não encontrado para o envio.", "validation")
      }
      const transferFiles = [
        { kind: "source" as const, file: selected.source, digest: entry.digest },
        ...(selected.poster && entry.poster ? [{ kind: "poster" as const, file: selected.poster, digest: entry.poster.digest }] : []),
      ]
      const totalBytes = transferFiles.reduce((sum, item) => sum + item.file.size, 0)
      let uploadedBefore = 0
      const track = (progress: number) => onProgress?.(entry.clientId, Math.round(progress * 100))
      const sendFile = async (kind: "source" | "poster", file: File, fileDigest: string) => {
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
                fileDigest,
              ].join(":"),
            onProgress: (uploaded, total) =>
              track(totalBytes ? ((uploadedBefore + (total ? uploaded / total : 0) * file.size) / totalBytes) * 0.85 : 0),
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
        await request("/api/catalog/upload", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...descriptor, stage: "verify" }),
        })
      }
      try {
        for (const transfer of transferFiles) {
          await sendFile(transfer.kind, transfer.file, transfer.digest)
          uploadedBefore += transfer.file.size
          track(totalBytes ? (uploadedBefore / totalBytes) * 0.85 : 0)
        }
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
