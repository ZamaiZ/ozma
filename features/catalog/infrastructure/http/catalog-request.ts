"use client"

import { CatalogError } from "@/features/catalog/application/errors"

export async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    credentials: "same-origin",
    cache: "no-store",
    ...init,
  })
  const data = await response.json().catch(() => null)
  if (!response.ok || data === null)
    throw new CatalogError(
      data?.message ?? "Não foi possível concluir a solicitação.",
      data?.code ?? "unavailable",
      data?.issues ?? [],
      typeof data?.diagnosticCode === "string" &&
        /^[0-9A-Z]{5}$/.test(data.diagnosticCode)
        ? data.diagnosticCode
        : undefined,
      typeof data?.diagnosticId === "string" &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(data.diagnosticId)
        ? data.diagnosticId
        : undefined,
      typeof data?.diagnosticStage === "string" &&
        /^[a-zA-Z0-9_.:/-]{1,100}$/.test(data.diagnosticStage)
        ? data.diagnosticStage
        : undefined,
      typeof data?.diagnosticOperation === "string" &&
        /^[a-zA-Z0-9_.:/-]{1,120}$/.test(data.diagnosticOperation)
        ? data.diagnosticOperation
        : undefined,
      typeof data?.diagnosticCategory === "string" &&
        /^[a-z_]{1,60}$/.test(data.diagnosticCategory)
        ? data.diagnosticCategory
        : undefined,
      typeof data?.diagnosticCause === "string" &&
        /^[a-z_]{1,80}$/.test(data.diagnosticCause)
        ? data.diagnosticCause
        : undefined,
      typeof data?.diagnosticReference === "string" &&
        /^[a-zA-Z0-9_$.]{1,160}$/.test(data.diagnosticReference)
        ? data.diagnosticReference
        : undefined
    )
  return data
}
export function read<T>(action: string, params: object) {
  const query = new URLSearchParams({ action })
  for (const [key, value] of Object.entries(params))
    if (value !== undefined) query.set(key, String(value))
  return request<T>(`/api/catalog?${query}`)
}
export function command<T>(action: string, input: object) {
  return request<T>("/api/catalog", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, ...input }),
  })
}
