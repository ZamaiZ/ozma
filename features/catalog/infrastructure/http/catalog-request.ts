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
