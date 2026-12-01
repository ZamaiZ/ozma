"use client"

import type {
  WorkoutExecution,
  WorkoutExecutionCommand,
  WorkoutExecutionDiscardResult,
  WorkoutExecutionDraftCommand,
  WorkoutExecutionMutationCommand,
  WorkoutExecutionSet,
  WorkoutExecutionSyncState,
} from "../../application/contracts/execution"
import type { WorkoutDetail } from "../../application/contracts/workout"
import type { WorkoutExecutionApi } from "../../application/ports/execution-api"
import { WorkoutError } from "../../application/errors"
import {
  clearWorkoutSessionLocalData,
  enqueueExecutionCommand,
  listLocallyDiscardedWorkoutSessions,
  listQueuedExecutionCommands,
  markWorkoutSessionDiscarded,
  queueWorkoutExecutionDiscard,
  readLocalCache,
  removeQueuedExecutionCommand,
  removeQueuedExecutionCommandsForSession,
  writeLocalCache,
} from "../offline/local-store"
import {
  legacyPrescriptionOrdinal,
  legacyPrescriptionPosition,
  normalizeWorkoutDetail,
  normalizeWorkoutExecution,
} from "./workout-compat"

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await fetch(url, {
      credentials: "same-origin",
      cache: "no-store",
      ...init,
    })
  } catch {
    throw new WorkoutError("Sem conexão. A ação foi guardada neste dispositivo.", "offline")
  }
  const data = await response.json().catch(() => null)
  if (!response.ok || data === null)
    throw new WorkoutError(
      data?.message ?? "Não foi possível sincronizar a execução.",
      data?.code ?? "unavailable",
      data?.issues ?? []
    )
  return data as T
}

function createId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID()
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (letter) => {
    const value = Math.floor(Math.random() * 16)
    return (letter === "x" ? value : (value & 0x3) | 0x8).toString(16)
  })
}

function isDiscardResult(value: unknown): value is WorkoutExecutionDiscardResult {
  return Boolean(value && typeof value === "object"
    && "type" in value && value.type === "discarded"
    && "sessionId" in value && typeof value.sessionId === "string")
}

function requestBackgroundSync() {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return
  void navigator.serviceWorker.ready.then((registration) => {
    const syncRegistration = registration as ServiceWorkerRegistration & {
      sync?: { register(tag: string): Promise<void> }
    }
    return syncRegistration.sync?.register("workout-outbox")
  }).catch(() => undefined)
}

export async function createStableWorkoutOperationId(value: unknown) {
  const encoded = new TextEncoder().encode(JSON.stringify(value))
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", encoded)).slice(0, 16)
    digest[6] = (digest[6] & 0x0f) | 0x50
    digest[8] = (digest[8] & 0x3f) | 0x80
    const hex = Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("")
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
  }
  return createId()
}

function localStart(sessionId: string, plan: WorkoutDetail, startedAt: string): WorkoutExecution {
  return {
    id: sessionId,
    planId: plan.id,
    planRevision: plan.revision,
    plan,
    status: "active",
    currentExerciseId: plan.exercises[0].exerciseId,
    activeSetId: null,
    restEndsAt: null,
    startedAt,
    endedAt: null,
    revision: 1,
    sets: [],
  }
}

function applyLocalCommand(
  current: WorkoutExecution,
  command: WorkoutExecutionMutationCommand
): WorkoutExecution {
  const now = new Date().toISOString()
  const revision = current.revision + 1

  if (command.type === "start") return current

  if (command.type === "select_exercise")
    return { ...current, currentExerciseId: command.exerciseId, revision }

  if (command.type === "start_set") {
    const exercise = current.plan.exercises.find((item) => item.exerciseId === current.currentExerciseId)
    if (!exercise) throw new WorkoutError("Exercício não encontrado no plano.", "validation")
    let prescriptionSetPosition: number | null
    if (command.prescriptionSetPosition !== undefined) {
      prescriptionSetPosition = command.prescriptionSetPosition
    } else if (command.blockPosition === null || command.blockPosition === undefined) {
      prescriptionSetPosition = null
    } else {
      prescriptionSetPosition = legacyPrescriptionPosition(
        exercise,
        command.blockPosition,
        legacyPrescriptionOrdinal(exercise, command.blockPosition, current.sets)
      )
    }
    const prescription = prescriptionSetPosition === null
      ? null
      : exercise.sets[prescriptionSetPosition - 1]
    if (prescriptionSetPosition !== null && !prescription)
      throw new WorkoutError("Série não encontrada no plano.", "validation")
    const ordinal = current.sets.filter((set) =>
      set.exerciseId === exercise.exerciseId
    ).length + 1
    const set: WorkoutExecutionSet = {
      id: command.setId,
      exerciseId: exercise.exerciseId,
      exerciseName: exercise.exercise.name,
      exercisePosition: exercise.position,
      prescriptionSetPosition,
      kind: prescription?.kind ?? "free",
      ordinal,
      prescribedRepsMin: prescription?.repsMin ?? null,
      prescribedRepsMax: prescription?.repsMax ?? null,
      repetitions: null,
      loadKg: null,
      startedAt: now,
      completedAt: null,
      restDurationSeconds: 0,
      restStartedAt: null,
      restEndsAt: null,
      restEndedAt: null,
      actualRestSeconds: 0,
    }
    return { ...current, activeSetId: set.id, sets: [...current.sets, set], revision }
  }

  if (command.type === "complete_set") {
    const restEndsAt = command.restSeconds > 0
      ? new Date(Date.now() + command.restSeconds * 1000).toISOString()
      : null
    const sets = current.sets.map((set) => set.id === command.setId
      ? {
          ...set,
          repetitions: command.repetitions,
          loadKg: command.loadKg,
          completedAt: now,
          restDurationSeconds: command.restSeconds,
          restStartedAt: restEndsAt ? now : null,
          restEndsAt,
        }
      : set)
    return { ...current, activeSetId: null, restEndsAt, sets, revision }
  }

  if (command.type === "edit_set") {
    const sets = current.sets.map((set) => set.id === command.setId
      ? { ...set, repetitions: command.repetitions, loadKg: command.loadKg }
      : set)
    return { ...current, sets, revision }
  }

  if (command.type === "acknowledge_rest") {
    const sets = current.sets.map((set) => set.restStartedAt && !set.restEndedAt
      ? { ...set, restEndedAt: now, actualRestSeconds: Math.max(0, Math.floor((Date.now() - new Date(set.restStartedAt).getTime()) / 1000)) }
      : set)
    return { ...current, restEndsAt: null, sets, revision }
  }

  const sets = current.sets.map((set) => set.restStartedAt && !set.restEndedAt
    ? {
        ...set,
        restEndedAt: now,
        actualRestSeconds: Math.max(0, Math.floor((Date.now() - new Date(set.restStartedAt).getTime()) / 1000)),
      }
    : set)
  return { ...current, status: "completed", endedAt: now, activeSetId: null, restEndsAt: null, sets, revision }
}

export function createWorkoutExecutionClient(ownerId: string): WorkoutExecutionApi {
  let syncInProgress: Promise<WorkoutExecutionSyncState> | null = null

  async function saveSession(session: WorkoutExecution) {
    if (await readLocalCache<boolean>(ownerId, "discarded-sessions", session.id).catch(() => false))
      return
    session = normalizeWorkoutExecution(session)
    try {
      await writeLocalCache(ownerId, "sessions", session.id, session)
      const sessions = await readLocalCache<WorkoutExecution[]>(ownerId, "sessions", "all") ?? []
      await writeLocalCache(ownerId, "sessions", "all", [
        session,
        ...sessions.filter((item) => item.id !== session.id),
      ].sort((left, right) => right.startedAt.localeCompare(left.startedAt)))
    } catch {
      // The server remains the source of truth when local storage is unavailable.
    }
  }

  async function cachedSessions() {
    try {
      const discarded = new Set(await listLocallyDiscardedWorkoutSessions(ownerId))
      return (await readLocalCache<unknown[]>(ownerId, "sessions", "all") ?? [])
        .map(normalizeWorkoutExecution)
        .filter((session) => !discarded.has(session.id))
    } catch {
      return []
    }
  }

  async function finishLocalDiscard(sessionId: string) {
    await markWorkoutSessionDiscarded(ownerId, sessionId)
    await clearWorkoutSessionLocalData(ownerId, sessionId)
    await removeQueuedExecutionCommandsForSession(ownerId, sessionId)
  }

  async function sync(): Promise<WorkoutExecutionSyncState> {
    if (syncInProgress) return syncInProgress
    syncInProgress = (async () => {
      let error: string | null = null
      let errorCode: string | null = null
      let pendingCount = 0
      try {
        const queue = await listQueuedExecutionCommands(ownerId)
        for (const entry of queue) {
          if (entry.sequence === undefined) continue
          try {
            if (entry.command.type !== "discard"
              && await readLocalCache<boolean>(ownerId, "discarded-sessions", entry.sessionId).catch(() => false)) {
              await removeQueuedExecutionCommand(entry.sequence)
              continue
            }
            const result = await request<unknown>("/api/workout-executions", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(entry.command),
            })
            if (isDiscardResult(result)) {
              await finishLocalDiscard(result.sessionId)
              continue
            }
            if (entry.command.type === "discard")
              throw new WorkoutError("O servidor não confirmou o encerramento sem registro.", "unavailable")
            const remote = normalizeWorkoutExecution(result)
            await removeQueuedExecutionCommand(entry.sequence)
            const remaining = await listQueuedExecutionCommands(ownerId)
            const discarded = await readLocalCache<boolean>(ownerId, "discarded-sessions", remote.id).catch(() => false)
            if (discarded) {
              await clearWorkoutSessionLocalData(ownerId, remote.id)
            } else if (!remaining.some((item) => item.sessionId === remote.id)) {
              await saveSession(remote)
            }
          } catch (cause) {
            if (cause instanceof WorkoutError && cause.code === "too_short" && entry.command.type === "finish") {
              await removeQueuedExecutionCommand(entry.sequence).catch(() => undefined)
              try {
                const remote = normalizeWorkoutExecution(await request<unknown>(
                  `/api/workout-executions?sessionId=${encodeURIComponent(entry.sessionId)}`
                ))
                await saveSession(remote)
              } catch {
                // Keep the latest local snapshot if the follow-up read is interrupted.
              }
              if (typeof window !== "undefined") {
                window.dispatchEvent(new CustomEvent("ozma:workout-finish-too-short", {
                  detail: { sessionId: entry.sessionId },
                }))
              }
              error = cause.message
              errorCode = cause.code
              break
            }
            error = cause instanceof Error ? cause.message : "A sincronização está pendente."
            errorCode = cause instanceof WorkoutError ? cause.code : null
            break
          }
        }
        pendingCount = (await listQueuedExecutionCommands(ownerId)).length
      } catch (cause) {
        error = cause instanceof Error ? cause.message : "Não foi possível ler a fila local."
        errorCode = cause instanceof WorkoutError ? cause.code : null
      }
      return { pendingCount, error, errorCode }
    })().finally(() => {
      syncInProgress = null
    })
    return syncInProgress
  }

  return {
    async list() {
      await sync()
      const local = await cachedSessions()
      try {
        const discarded = new Set(await listLocallyDiscardedWorkoutSessions(ownerId))
        const remote = (await request<unknown[]>("/api/workout-executions"))
          .map(normalizeWorkoutExecution)
          .filter((session) => !discarded.has(session.id))
        const pending = await listQueuedExecutionCommands(ownerId).catch(() => [])
        const pendingIds = new Set(pending.map((item) => item.sessionId))
        const combined = [
          ...local.filter((item) => pendingIds.has(item.id)),
          ...remote.filter((item) => !pendingIds.has(item.id)),
        ]
        await Promise.all(combined.map(saveSession))
        try {
          await writeLocalCache(ownerId, "sessions", "all", combined)
        } catch {
          // An online history remains usable when IndexedDB is unavailable.
        }
        return combined
      } catch (error) {
        if (local.length) return local
        throw error
      }
    },

    async get(sessionId: string) {
      if (await readLocalCache<boolean>(ownerId, "discarded-sessions", sessionId).catch(() => false))
        throw new WorkoutError("Este treino foi encerrado sem registro.", "not_found")
      let cached: WorkoutExecution | null = null
      try {
        const value = await readLocalCache<unknown>(ownerId, "sessions", sessionId)
        cached = value ? normalizeWorkoutExecution(value) : null
      } catch {
        cached = null
      }
      const pending = await listQueuedExecutionCommands(ownerId).catch(() => [])
      if (cached && pending.some((item) => item.sessionId === sessionId)) return cached
      try {
        const remote = normalizeWorkoutExecution(await request<unknown>(`/api/workout-executions?sessionId=${encodeURIComponent(sessionId)}`))
        await saveSession(remote)
        return remote
      } catch (error) {
        if (cached) return cached
        throw error
      }
    },

    async start(plan: WorkoutDetail) {
      const sessionId = createId()
      const startedAt = new Date().toISOString()
      const operation: WorkoutExecutionCommand = {
        type: "start",
        operationId: createId(),
        sessionId,
        planId: plan.id,
        planRevision: plan.revision,
        startedAt,
      }
      plan = normalizeWorkoutDetail(plan)
      const optimistic = localStart(sessionId, plan, startedAt)
      await saveSession(optimistic)
      try {
        await enqueueExecutionCommand(ownerId, sessionId, operation)
      } catch (cause) {
        const remote = normalizeWorkoutExecution(await request<unknown>("/api/workout-executions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(operation),
        }))
        await saveSession(remote)
        return remote
      }
      await sync()
      return this.get(sessionId)
    },

    async command(sessionId: string, draft: WorkoutExecutionDraftCommand) {
      const current = await this.get(sessionId)
      const normalizedDraft = draft.type === "start_set"
        ? {
            ...draft,
            setId: await createStableWorkoutOperationId(`${ownerId}:${sessionId}:${current.revision}:set`),
          }
        : draft
      const operationId = await createStableWorkoutOperationId(
        `${ownerId}:${sessionId}:${current.revision}:${JSON.stringify(normalizedDraft)}`
      )
      const operation = {
        ...normalizedDraft,
        operationId,
        sessionId,
        expectedRevision: current.revision,
      } as WorkoutExecutionMutationCommand
      const optimistic = applyLocalCommand(current, operation)
      await saveSession(optimistic)
      let queuedSequence: number
      try {
        queuedSequence = await enqueueExecutionCommand(ownerId, sessionId, operation)
      } catch {
        try {
          const remote = normalizeWorkoutExecution(await request<unknown>("/api/workout-executions", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(operation),
          }))
          await saveSession(remote)
          return remote
        } catch (cause) {
          await saveSession(current)
          throw cause
        }
      }
      const syncState = await sync()
      if (draft.type === "finish" && syncState.errorCode === "too_short") {
        await removeQueuedExecutionCommand(queuedSequence).catch(() => undefined)
        try {
          const remote = normalizeWorkoutExecution(await request<unknown>(
            `/api/workout-executions?sessionId=${encodeURIComponent(sessionId)}`
          ))
          await saveSession(remote)
        } catch {
          await saveSession(current)
        }
        throw new WorkoutError("Treinos com menos de 5 minutos não são registrados.", "too_short")
      }
      return this.get(sessionId)
    },

    async discard(sessionId: string) {
      const command: WorkoutExecutionCommand = {
        type: "discard",
        operationId: createId(),
        sessionId,
      }
      try {
        await queueWorkoutExecutionDiscard(ownerId, command)
      } catch {
        const result = await request<unknown>("/api/workout-executions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(command),
        })
        if (!isDiscardResult(result))
          throw new WorkoutError("O servidor não confirmou o encerramento sem registro.", "unavailable")
        await finishLocalDiscard(sessionId).catch(() => undefined)
        return { pendingSync: false }
      }

      await sync()
      const pending = await listQueuedExecutionCommands(ownerId).catch(() => [])
      const pendingSync = pending.some((entry) => entry.sessionId === sessionId)
      if (pendingSync) requestBackgroundSync()
      return { pendingSync }
    },

    sync,
  }
}
