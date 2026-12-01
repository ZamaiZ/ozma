const WORKOUT_DB = "ozma-workouts-v1"
const WORKOUT_DB_VERSION = 1
const OUTBOX = "outbox"

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting())
})

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim())
})

self.addEventListener("message", (event) => {
  if (event.data?.type === "close-workout-set") {
    event.waitUntil(closeNotifications((data) => data.setId === event.data.setId))
  }
  if (event.data?.type === "close-workout-session") {
    event.waitUntil(closeNotifications((data) => data.sessionId === event.data.sessionId))
  }
})

self.addEventListener("push", (event) => {
  if (!event.data) return
  let payload
  try {
    payload = event.data.json()
  } catch {
    payload = { title: "Ozma", body: "Há uma atualização no seu treino." }
  }
  const notification = {
    body: payload.body || "Seu descanso terminou. Toque para voltar ao treino.",
    icon: "/brand/app-icons/pwa/dark-icon-192.png",
    badge: "/brand/app-icons/pwa/dark-icon-192.png",
    tag: payload.tag || `workout-${payload.data?.sessionId || "timer"}`,
    renotify: true,
    requireInteraction: true,
    vibrate: [250, 120, 250, 120, 500],
    data: payload.data || {},
    actions: [
      { action: "acknowledge-rest", title: "Encerrar alarme" },
      { action: "open", title: "Abrir treino" },
    ],
  }
  event.waitUntil(self.registration.showNotification(payload.title || "Descanso concluído", notification))
})

self.addEventListener("notificationclick", (event) => {
  const notification = event.notification
  const data = notification.data || {}
  notification.close()

  if (event.action === "open" || !event.action) {
    event.waitUntil(self.clients.openWindow("/training"))
    return
  }

  if (event.action === "acknowledge-rest" || event.action === "complete-set") {
    event.waitUntil(performWorkoutAction(event.action, data))
  }
})

async function performWorkoutAction(action, data) {
  const command = action === "complete-set"
    ? {
        type: "complete_set",
        operationId: data.operationId,
        sessionId: data.sessionId,
        expectedRevision: data.expectedRevision,
        setId: data.setId,
        repetitions: data.repetitions,
        loadKg: data.loadKg,
        restSeconds: data.restSeconds,
      }
    : {
        type: "acknowledge_rest",
        operationId: data.operationId,
        sessionId: data.sessionId,
        expectedRevision: data.expectedRevision,
        restEndsAt: data.dueAt,
      }

  try {
    const response = await fetch("/api/workout-executions", {
      method: "POST",
      credentials: "include",
      cache: "no-store",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(command),
    })
    if (!response.ok) throw new Error(`workout-action-${response.status}`)
    const result = await response.json().catch(() => null)
    if (result?.type === "discarded" && typeof result.sessionId === "string") {
      const database = await openWorkoutDatabase()
      try {
        await clearWorkoutSessionData(database, data.ownerId, result.sessionId)
      } finally {
        database.close()
      }
      await closeNotifications((notificationData) => notificationData.sessionId === result.sessionId)
    }
    await notifyClients({ type: "workout-action-result", sessionId: data.sessionId, ok: true })
  } catch {
    let queued = false
    try {
      await enqueueWorkerCommand(data.ownerId, data.sessionId, command)
      queued = true
    } catch {
      // The open training screen offers the local session if persistent storage is unavailable.
    }
    await notifyClients({
      type: "workout-action-result",
      sessionId: data.sessionId,
      ok: false,
      message: queued
        ? "A ação está guardada neste dispositivo e será sincronizada ao reconectar."
        : "A ação não foi sincronizada. Abra o treino para registrar os valores manualmente.",
    })
    await self.clients.openWindow("/training")
    if (queued) {
      try {
        await self.registration.sync.register("workout-outbox")
      } catch {
        // Opening the training page retries the durable queue when Background Sync is unavailable.
      }
    }
  }
}

async function notifyClients(message) {
  const clients = await self.clients.matchAll({ type: "window", includeUncontrolled: true })
  for (const client of clients) client.postMessage(message)
}

async function closeNotifications(matches) {
  const notifications = await self.registration.getNotifications()
  for (const notification of notifications) {
    if (matches(notification.data || {})) notification.close()
  }
}

function openWorkoutDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(WORKOUT_DB, WORKOUT_DB_VERSION)
    request.onupgradeneeded = () => {
      const database = request.result
      if (!database.objectStoreNames.contains("cache")) database.createObjectStore("cache", { keyPath: "key" })
      if (!database.objectStoreNames.contains(OUTBOX)) database.createObjectStore(OUTBOX, { keyPath: "sequence", autoIncrement: true })
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

function workerCacheKey(ownerId, kind, id) {
  return `${ownerId}:${kind}:${id}`
}

async function isWorkoutSessionDiscarded(ownerId, sessionId) {
  const database = await openWorkoutDatabase()
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction("cache", "readonly")
      const request = transaction.objectStore("cache").get(
        workerCacheKey(ownerId, "discarded-sessions", sessionId)
      )
      request.onsuccess = () => resolve(request.result?.value === true)
      request.onerror = () => reject(request.error)
    })
  } finally {
    database.close()
  }
}

async function clearWorkoutSessionData(database, ownerId, sessionId) {
  await new Promise((resolve, reject) => {
    const transaction = database.transaction(["cache", OUTBOX], "readwrite")
    const cache = transaction.objectStore("cache")
    const outbox = transaction.objectStore(OUTBOX)
    const now = Date.now()
    const sessionCacheKey = workerCacheKey(ownerId, "sessions", sessionId)
    const draftCacheKey = workerCacheKey(ownerId, "set-drafts", sessionId)

    cache.delete(sessionCacheKey)
    cache.delete(draftCacheKey)
    cache.put({
      key: workerCacheKey(ownerId, "discarded-sessions", sessionId),
      ownerId,
      kind: "discarded-sessions",
      value: true,
      updatedAt: now,
    })

    const cacheRequest = cache.get(workerCacheKey(ownerId, "sessions", "all"))
    cacheRequest.onsuccess = () => {
      const entry = cacheRequest.result
      if (entry && Array.isArray(entry.value)) {
        cache.put({
          ...entry,
          value: entry.value.filter((session) => !session || session.id !== sessionId),
          updatedAt: now,
        })
      }
    }
    cacheRequest.onerror = () => reject(cacheRequest.error)

    const outboxRequest = outbox.getAll()
    outboxRequest.onsuccess = () => {
      for (const entry of outboxRequest.result) {
        if (entry.ownerId === ownerId && entry.sessionId === sessionId)
          outbox.delete(entry.sequence)
      }
    }
    outboxRequest.onerror = () => reject(outboxRequest.error)

    transaction.oncomplete = resolve
    transaction.onerror = () => reject(transaction.error)
    transaction.onabort = () => reject(transaction.error)
  })
}

async function enqueueWorkerCommand(ownerId, sessionId, command) {
  if (!ownerId || !command.operationId || !sessionId) return
  if (await isWorkoutSessionDiscarded(ownerId, sessionId)) return
  const database = await openWorkoutDatabase()
  await new Promise((resolve, reject) => {
    const transaction = database.transaction(OUTBOX, "readwrite")
    transaction.objectStore(OUTBOX).add({ ownerId, sessionId, command, queuedAt: new Date().toISOString() })
    transaction.oncomplete = resolve
    transaction.onerror = () => reject(transaction.error)
    transaction.onabort = () => reject(transaction.error)
  })
  database.close()
}

self.addEventListener("sync", (event) => {
  if (event.tag === "workout-outbox") event.waitUntil(flushWorkerOutbox())
})

async function flushWorkerOutbox() {
  const database = await openWorkoutDatabase()
  const identityResponse = await fetch("/api/realtime/access-token", {
    credentials: "include",
    cache: "no-store",
    headers: { Accept: "application/json" },
  }).catch(() => null)
  if (!identityResponse?.ok) {
    database.close()
    return
  }
  const identity = await identityResponse.json().catch(() => null)
  if (typeof identity?.userId !== "string") {
    database.close()
    return
  }
  const entries = await new Promise((resolve, reject) => {
    const transaction = database.transaction(OUTBOX, "readonly")
    const request = transaction.objectStore(OUTBOX).getAll()
    request.onsuccess = () => resolve(request.result
      .filter((entry) => entry.ownerId === identity.userId)
      .sort((left, right) => left.sequence - right.sequence))
    request.onerror = () => reject(request.error)
  })
  for (const entry of entries) {
    try {
      const response = await fetch("/api/workout-executions", {
        method: "POST",
        credentials: "include",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(entry.command),
      })
      if (!response.ok) break
      const result = await response.json().catch(() => null)
      if (result?.type === "discarded" && typeof result.sessionId === "string") {
        await clearWorkoutSessionData(database, entry.ownerId, result.sessionId)
        await closeNotifications((data) => data.sessionId === result.sessionId)
        await notifyClients({ type: "workout-discard-result", sessionId: result.sessionId, ok: true })
        continue
      }
      await new Promise((resolve, reject) => {
        const transaction = database.transaction(OUTBOX, "readwrite")
        transaction.objectStore(OUTBOX).delete(entry.sequence)
        transaction.oncomplete = resolve
        transaction.onerror = () => reject(transaction.error)
      })
    } catch {
      break
    }
  }
  database.close()
}
