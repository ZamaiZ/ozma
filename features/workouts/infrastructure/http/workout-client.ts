"use client"

import { WorkoutError } from "../../application/errors"
import type {
  WorkoutCatalog,
  WorkoutDetail,
  WorkoutDraft,
  WorkoutLibraryItem,
} from "../../application/contracts/workout"
import type { WorkoutApi } from "../../application/ports/workout-api"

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
      data?.issues ?? []
    )
  return data as T
}

export const workoutClient: WorkoutApi = {
  list: () => request<WorkoutLibraryItem[]>("/api/workouts"),
  get: (id: string) =>
    request<WorkoutDetail>(`/api/workouts/${encodeURIComponent(id)}`),
  catalog: () => request<WorkoutCatalog>("/api/workouts/catalog"),
  save: (draft: WorkoutDraft) =>
    request<{ id: string }>(draft.id ? `/api/workouts/${draft.id}` : "/api/workouts", {
      method: draft.id ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(draft),
    }),
  delete: (id: string) =>
    request<{ deleted: true }>(`/api/workouts/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),
  mediaUrl: (id: string, poster = false) => {
    const query = new URLSearchParams({ id })
    if (poster) query.set("poster", "1")
    return `/api/workouts/catalog/media?${query}`
  },
}
