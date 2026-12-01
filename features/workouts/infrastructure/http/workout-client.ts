"use client"

import { WorkoutError } from "../../application/errors"
import type {
  WorkoutCatalog,
  WorkoutDetail,
  WorkoutDraft,
  WorkoutLibraryItem,
} from "../../application/contracts/workout"
import type { WorkoutApi } from "../../application/ports/workout-api"
import { readLocalCache, writeLocalCache } from "../offline/local-store"
import { normalizeWorkoutDetail, normalizeWorkoutLibrary } from "./workout-compat"

async function cachedValue<T>(ownerId: string, kind: string, id: string) {
  try {
    return await readLocalCache<T>(ownerId, kind, id)
  } catch {
    return null
  }
}

async function cacheValue(ownerId: string, kind: string, id: string, value: unknown) {
  try {
    await writeLocalCache(ownerId, kind, id, value)
  } catch {
    // IndexedDB can be unavailable in restricted browser modes; online use remains available.
  }
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    credentials: "same-origin",
    cache: "no-store",
    ...init,
  })
  const data = await response.json().catch(() => null)
  if (!response.ok || data === null)
    throw new WorkoutError(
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
  return data as T
}

export function createWorkoutClient(ownerId: string): WorkoutApi {
  return {
    async list() {
      try {
        const items = normalizeWorkoutLibrary(await request<unknown>("/api/workouts")) as WorkoutLibraryItem[]
        await cacheValue(ownerId, "plans", "library", items)
        return items
      } catch (error) {
        const cached = await cachedValue<unknown>(ownerId, "plans", "library")
        if (cached) return normalizeWorkoutLibrary(cached) as WorkoutLibraryItem[]
        throw error
      }
    },
    async get(id: string) {
      try {
        const detail = normalizeWorkoutDetail(await request<unknown>(`/api/workouts/${encodeURIComponent(id)}`))
        await cacheValue(ownerId, "plans", id, detail)
        return detail
      } catch (error) {
        const cached = await cachedValue<unknown>(ownerId, "plans", id)
        if (cached) return normalizeWorkoutDetail(cached)
        throw error
      }
    },
    catalog: () => request<WorkoutCatalog>("/api/workouts/catalog"),
    save: async (draft: WorkoutDraft) => {
      const saved = await request<{ id: string }>(draft.id ? `/api/workouts/${draft.id}` : "/api/workouts", {
        method: draft.id ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      })
      try {
        const [detail, items] = await Promise.all([
          request<unknown>(`/api/workouts/${saved.id}`).then(normalizeWorkoutDetail),
          request<unknown>("/api/workouts").then((value) => normalizeWorkoutLibrary(value) as WorkoutLibraryItem[]),
        ])
        await Promise.all([
          cacheValue(ownerId, "plans", saved.id, detail),
          cacheValue(ownerId, "plans", "library", items),
        ])
      } catch {
        // The save already succeeded; a cache refresh must not turn it into a failure.
      }
      return saved
    },
    delete: async (id: string) => {
      const result = await request<{ deleted: true }>(`/api/workouts/${encodeURIComponent(id)}`, {
        method: "DELETE",
      })
      const cached = await cachedValue<unknown>(ownerId, "plans", "library")
      await cacheValue(ownerId, "plans", "library", normalizeWorkoutLibrary(cached).filter((item) => item.id !== id))
      return result
    },
    mediaUrl: (id: string, poster = false) => {
      const query = new URLSearchParams({ id })
      if (poster) query.set("poster", "1")
      return `/api/workouts/catalog/media?${query}`
    },
  }
}
