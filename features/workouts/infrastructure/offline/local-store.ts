import type { WorkoutExecutionCommand } from "../../application/contracts/execution"

const databaseName = "ozma-workouts-v1"
const databaseVersion = 1
const cacheStoreName = "cache"
const outboxStoreName = "outbox"

type CacheEntry = {
  key: string
  ownerId: string
  kind: string
  value: unknown
  updatedAt: number
}

export type QueuedExecutionCommand = {
  sequence?: number
  ownerId: string
  sessionId: string
  command: WorkoutExecutionCommand
  queuedAt: string
}

export type WorkoutExecutionDiscardCommand = Extract<WorkoutExecutionCommand, { type: "discard" }>

function openDatabase() {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(new Error("O armazenamento local não está disponível."))
  }

  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(databaseName, databaseVersion)
    request.onupgradeneeded = () => {
      const database = request.result
      if (!database.objectStoreNames.contains(cacheStoreName))
        database.createObjectStore(cacheStoreName, { keyPath: "key" })
      if (!database.objectStoreNames.contains(outboxStoreName))
        database.createObjectStore(outboxStoreName, {
          keyPath: "sequence",
          autoIncrement: true,
        })
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error("Falha no armazenamento local."))
  })
}

function cacheKey(ownerId: string, kind: string, id: string) {
  return `${ownerId}:${kind}:${id}`
}

export async function readLocalCache<T>(
  ownerId: string,
  kind: string,
  id: string
): Promise<T | null> {
  const database = await openDatabase()
  try {
    return await new Promise<T | null>((resolve, reject) => {
      const transaction = database.transaction(cacheStoreName, "readonly")
      const request = transaction.objectStore(cacheStoreName).get(cacheKey(ownerId, kind, id))
      request.onsuccess = () => resolve((request.result?.value as T | undefined) ?? null)
      request.onerror = () => reject(request.error ?? new Error("Falha ao ler dados locais."))
    })
  } finally {
    database.close()
  }
}

export async function writeLocalCache(
  ownerId: string,
  kind: string,
  id: string,
  value: unknown
) {
  const database = await openDatabase()
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(cacheStoreName, "readwrite")
      transaction.objectStore(cacheStoreName).put({
        key: cacheKey(ownerId, kind, id),
        ownerId,
        kind,
        value,
        updatedAt: Date.now(),
      } satisfies CacheEntry)
      transaction.oncomplete = () => resolve()
      transaction.onerror = () => reject(transaction.error ?? new Error("Falha ao salvar dados locais."))
      transaction.onabort = () => reject(transaction.error ?? new Error("Gravação local cancelada."))
    })
  } finally {
    database.close()
  }
}

export async function removeLocalCache(ownerId: string, kind: string, id: string) {
  const database = await openDatabase()
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(cacheStoreName, "readwrite")
      transaction.objectStore(cacheStoreName).delete(cacheKey(ownerId, kind, id))
      transaction.oncomplete = () => resolve()
      transaction.onerror = () => reject(transaction.error ?? new Error("Falha ao remover dados locais."))
      transaction.onabort = () => reject(transaction.error ?? new Error("Remoção local cancelada."))
    })
  } finally {
    database.close()
  }
}

export async function enqueueExecutionCommand(
  ownerId: string,
  sessionId: string,
  command: WorkoutExecutionCommand
) {
  const database = await openDatabase()
  try {
    return await new Promise<number>((resolve, reject) => {
      const transaction = database.transaction(outboxStoreName, "readwrite")
      const request = transaction.objectStore(outboxStoreName).add({
        ownerId,
        sessionId,
        command,
        queuedAt: new Date().toISOString(),
      } satisfies QueuedExecutionCommand)
      let sequence: number | null = null
      request.onsuccess = () => { sequence = request.result as number }
      request.onerror = () => reject(request.error ?? new Error("Falha ao colocar ação na fila local."))
      transaction.oncomplete = () => {
        if (sequence === null) reject(new Error("A ação não foi confirmada na fila local."))
        else resolve(sequence)
      }
      transaction.onerror = () => reject(transaction.error ?? new Error("Falha ao colocar ação na fila local."))
      transaction.onabort = () => reject(transaction.error ?? new Error("Gravação da fila local cancelada."))
    })
  } finally {
    database.close()
  }
}

export async function listQueuedExecutionCommands(ownerId: string) {
  const database = await openDatabase()
  try {
    return await new Promise<QueuedExecutionCommand[]>((resolve, reject) => {
      const transaction = database.transaction(outboxStoreName, "readonly")
      const request = transaction.objectStore(outboxStoreName).getAll()
      request.onsuccess = () => resolve(
        (request.result as QueuedExecutionCommand[])
          .filter((entry) => entry.ownerId === ownerId)
          .sort((left, right) => (left.sequence ?? 0) - (right.sequence ?? 0))
      )
      request.onerror = () => reject(request.error ?? new Error("Falha ao ler ações pendentes."))
    })
  } finally {
    database.close()
  }
}

export async function removeQueuedExecutionCommand(sequence: number) {
  const database = await openDatabase()
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(outboxStoreName, "readwrite")
      transaction.objectStore(outboxStoreName).delete(sequence)
      transaction.oncomplete = () => resolve()
      transaction.onerror = () => reject(transaction.error ?? new Error("Falha ao sincronizar a fila local."))
      transaction.onabort = () => reject(transaction.error ?? new Error("Sincronização local cancelada."))
    })
  } finally {
    database.close()
  }
}

export async function removeQueuedExecutionCommandsForSession(ownerId: string, sessionId: string) {
  const database = await openDatabase()
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(outboxStoreName, "readwrite")
      const store = transaction.objectStore(outboxStoreName)
      const request = store.getAll()
      request.onsuccess = () => {
        for (const entry of request.result as QueuedExecutionCommand[]) {
          if (entry.ownerId === ownerId && entry.sessionId === sessionId && entry.sequence !== undefined)
            store.delete(entry.sequence)
        }
      }
      request.onerror = () => reject(request.error ?? new Error("Falha ao ler ações pendentes."))
      transaction.oncomplete = () => resolve()
      transaction.onerror = () => reject(transaction.error ?? new Error("Falha ao limpar ações pendentes."))
      transaction.onabort = () => reject(transaction.error ?? new Error("Limpeza das ações pendentes cancelada."))
    })
  } finally {
    database.close()
  }
}

export async function queueWorkoutExecutionDiscard(
  ownerId: string,
  command: WorkoutExecutionDiscardCommand
) {
  const database = await openDatabase()
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction([cacheStoreName, outboxStoreName], "readwrite")
      const cache = transaction.objectStore(cacheStoreName)
      const outbox = transaction.objectStore(outboxStoreName)
      const now = Date.now()

      cache.put({
        key: cacheKey(ownerId, "discarded-sessions", command.sessionId),
        ownerId,
        kind: "discarded-sessions",
        value: true,
        updatedAt: now,
      } satisfies CacheEntry)
      cache.delete(cacheKey(ownerId, "sessions", command.sessionId))
      cache.delete(cacheKey(ownerId, "set-drafts", command.sessionId))

      const sessionsRequest = cache.get(cacheKey(ownerId, "sessions", "all"))
      sessionsRequest.onsuccess = () => {
        const entry = sessionsRequest.result as CacheEntry | undefined
        if (entry && Array.isArray(entry.value)) {
          cache.put({
            ...entry,
            value: entry.value.filter((item) =>
              !item || typeof item !== "object" || !("id" in item) || item.id !== command.sessionId
            ),
            updatedAt: now,
          } satisfies CacheEntry)
        }
      }
      sessionsRequest.onerror = () => reject(sessionsRequest.error ?? new Error("Falha ao atualizar o cache de treinos."))

      const queueRequest = outbox.getAll()
      queueRequest.onsuccess = () => {
        for (const entry of queueRequest.result as QueuedExecutionCommand[]) {
          if (entry.ownerId === ownerId && entry.sessionId === command.sessionId && entry.sequence !== undefined)
            outbox.delete(entry.sequence)
        }
        outbox.add({
          ownerId,
          sessionId: command.sessionId,
          command,
          queuedAt: new Date().toISOString(),
        } satisfies QueuedExecutionCommand)
      }
      queueRequest.onerror = () => reject(queueRequest.error ?? new Error("Falha ao ler ações pendentes."))

      transaction.oncomplete = () => resolve()
      transaction.onerror = () => reject(transaction.error ?? new Error("Falha ao guardar o encerramento local."))
      transaction.onabort = () => reject(transaction.error ?? new Error("Encerramento local cancelado."))
    })
  } finally {
    database.close()
  }
}

export async function listLocallyDiscardedWorkoutSessions(ownerId: string) {
  const database = await openDatabase()
  try {
    return await new Promise<string[]>((resolve, reject) => {
      const transaction = database.transaction(cacheStoreName, "readonly")
      const request = transaction.objectStore(cacheStoreName).getAll()
      request.onsuccess = () => {
        const prefix = `${ownerId}:discarded-sessions:`
        resolve((request.result as CacheEntry[])
          .filter((entry) => entry.ownerId === ownerId && entry.kind === "discarded-sessions" && entry.value === true)
          .map((entry) => entry.key.startsWith(prefix) ? entry.key.slice(prefix.length) : "")
          .filter(Boolean))
      }
      request.onerror = () => reject(request.error ?? new Error("Falha ao ler encerramentos locais."))
    })
  } finally {
    database.close()
  }
}

export async function markWorkoutSessionDiscarded(ownerId: string, sessionId: string) {
  await writeLocalCache(ownerId, "discarded-sessions", sessionId, true)
}

export async function clearWorkoutSessionLocalData(ownerId: string, sessionId: string) {
  await Promise.all([
    removeLocalCache(ownerId, "sessions", sessionId),
    removeLocalCache(ownerId, "set-drafts", sessionId),
  ])
  const sessions = await readLocalCache<unknown[]>(ownerId, "sessions", "all")
  if (Array.isArray(sessions)) {
    await writeLocalCache(ownerId, "sessions", "all", sessions.filter((item) =>
      !item || typeof item !== "object" || !("id" in item) || item.id !== sessionId
    ))
  }
}
