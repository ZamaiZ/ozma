"use client"

import { CatalogError, catalogMimeTypes, mediaLimits } from "./contracts"
import type { CatalogEntity, CatalogGroup, CatalogHistoryPage, CatalogPage, CatalogQuery, CatalogRecord, CatalogSaveInput, CatalogSaveResult } from "./contracts"
import { Upload } from "tus-js-client"

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { credentials: "same-origin", cache: "no-store", ...init })
  const data = await response.json().catch(() => null)
  if (!response.ok || data === null) throw new CatalogError(data?.message ?? "Não foi possível concluir a solicitação.", data?.code ?? "unavailable", data?.issues ?? [])
  return data
}
function read<T>(action: string, params: object) {
  const query = new URLSearchParams({ action })
  for (const [key, value] of Object.entries(params)) if (value !== undefined) query.set(key, String(value))
  return request<T>(`/api/catalog?${query}`)
}
function command<T>(action: string, input: object) {
  return request<T>("/api/catalog", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, ...input }) })
}
export function listCatalog(query: CatalogQuery) { return read<CatalogPage>("list", query) }
export function listGroups(query: Omit<CatalogQuery, "entity">) { return read<CatalogPage<CatalogGroup>>("list", { ...query, entity: "group" }) }
export function getCatalogDetail(entity: CatalogEntity, id: string) { return read<CatalogRecord>("detail", { entity, id }) }
export function getCatalogHistory(entity: CatalogEntity, id: string, cursor?: string | null) { return read<CatalogHistoryPage>("history", { entity, id, cursor: cursor ?? undefined }) }
export async function setCatalogStatus(entity: CatalogEntity, id: string, isActive: boolean, revision: number) { await command("status", { entity, id, isActive, revision }) }
export async function deleteCatalogRecord(entity: CatalogEntity, id: string, revision: number) { await command("delete", { entity, id, revision }) }
export function createInlineGroup(name: string) { return command<CatalogGroup>("inline", { name }) }

async function poster(file: File): Promise<Blob | null> {
  const url = URL.createObjectURL(file)
  const source = file.type.startsWith("video/") ? document.createElement("video") : new Image()
  try {
    await new Promise<void>((resolve, reject) => {
      const timer = window.setTimeout(() => reject(new Error("preview")), 8000)
      const finish = () => { clearTimeout(timer); resolve() }
      source.onerror = () => { clearTimeout(timer); reject(new Error("preview")) }
      if (source instanceof HTMLVideoElement) { source.muted = true; source.preload = "auto"; source.onloadeddata = finish }
      else source.onload = finish
      source.src = url
    })
    const w = source instanceof HTMLVideoElement ? source.videoWidth : source.naturalWidth
    const h = source instanceof HTMLVideoElement ? source.videoHeight : source.naturalHeight
    if (!w || !h) return null
    const canvas = document.createElement("canvas")
    const ratio = Math.min(1, 480 / Math.max(w, h))
    canvas.width = Math.max(1, Math.round(w * ratio))
    canvas.height = Math.max(1, Math.round(h * ratio))
    canvas.getContext("2d")?.drawImage(source, 0, 0, canvas.width, canvas.height)
    return await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.78))
  } catch { return null } finally { URL.revokeObjectURL(url) }
}

export async function saveCatalog(input: CatalogSaveInput, files: Record<string, File> = {}, onProgress?: (clientId: string, progress: number) => void) {
  const uploads: { clientId: string; name: string; size: number; mimeType: string; digest: string }[] = []
  let total = 0
  if (!input.items.length || input.items.length > mediaLimits.items) throw new CatalogError("Use de 1 a 25 registros por lote.", "validation")
  for (const item of input.items.filter((entry) => entry.mediaIntent === "replace")) {
    const file = files[item.clientId]
    if (!file || !file.size || !catalogMimeTypes.includes(file.type) || file.size > (file.type.startsWith("video/") ? mediaLimits.video : mediaLimits.image)) {
      throw new CatalogError("Arquivo inválido.", "validation", [{ clientId: item.clientId, field: "media", message: "Confira o formato e o tamanho do arquivo." }])
    }
    total += file.size
    if (total > mediaLimits.total) throw new CatalogError("O lote excede 250 MiB.", "validation")
    const hash = await crypto.subtle.digest("SHA-256", await file.arrayBuffer())
    uploads.push({ clientId: item.clientId, name: file.name, size: file.size, mimeType: file.type, digest: Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, "0")).join("") })
  }
  const prepared = await command<{ result: CatalogSaveResult | null }>("prepare", { ...input, uploads })
  if (prepared.result) return prepared.result
  const queue = [...uploads]
  let stopped = false
  async function worker() {
    while (!stopped) {
      const entry = queue.shift()
      if (!entry) return
      const file = files[entry.clientId]
      const track = (ratio: number) => onProgress?.(entry.clientId, Math.round(ratio * 100))
      const send = async (kind: "original" | "poster", blob: Blob) => {
        const descriptor = { operationId: input.operationId, clientId: entry.clientId, kind }
        const authorization = await request<{ uploadEndpoint: string; objectName: string; signedUrl: string | null; token: string | null; apiKey: string; exists: boolean }>("/api/catalog/upload", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...descriptor, stage: "authorize" }),
        })
        if (!authorization.exists && blob.size > 6 * 1024 ** 2) {
          if (!authorization.token) throw new CatalogError("Não foi possível autorizar o envio da mídia.", "upload")
          const upload = new Upload(blob, {
            endpoint: authorization.uploadEndpoint,
            headers: { apikey: authorization.apiKey, "x-signature": authorization.token, "x-upsert": "false" },
            metadata: { bucketName: "catalog-media", objectName: authorization.objectName, contentType: blob.type },
            chunkSize: 6 * 1024 ** 2,
            retryDelays: [0, 3000, 5000, 10000, 20000],
            uploadDataDuringCreation: true,
            removeFingerprintOnSuccess: true,
            fingerprint: async () => ["ozma-catalog", input.operationId, entry.clientId, kind, blob.size, entry.digest].join(":"),
            onProgress: (uploaded, total) => track(total ? uploaded / total : 0),
          })
          const previous = await upload.findPreviousUploads()
          if (previous.length) upload.resumeFromPreviousUpload(previous[0])
          await new Promise<void>((resolve, reject) => {
            upload.options.onSuccess = () => resolve()
            upload.options.onError = reject
            upload.start()
          })
        } else if (!authorization.exists) {
          if (!authorization.signedUrl) throw new CatalogError("Não foi possível autorizar o envio da mídia.", "upload")
          const uploaded = await fetch(authorization.signedUrl, {
            method: "PUT",
            headers: { apikey: authorization.apiKey, "Content-Type": blob.type, "x-upsert": "false" },
            body: blob,
          })
          if (!uploaded.ok) throw new CatalogError("Falha ao enviar mídia. Tente novamente.", "upload")
        }
        await request("/api/catalog/upload", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...descriptor, stage: "verify" }),
        })
      }
      try {
        await send("original", file)
        const thumb = await poster(file)
        if (thumb && thumb.size <= 512 * 1024) await send("poster", thumb)
        track(1)
      } catch (error) {
        stopped = true
        throw error
      }
    }
  }
  const results = await Promise.allSettled([worker(), worker()])
  for (const result of results) if (result.status === "rejected") throw result.reason
  return command<CatalogSaveResult>("commit", { operationId: input.operationId })
}
