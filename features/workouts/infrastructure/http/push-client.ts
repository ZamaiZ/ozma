"use client"

export type WorkoutLockScreenAction = {
  ownerId: string
  sessionId: string
  expectedRevision: number
  operationId: string
  setId: string
  repetitions: number
  loadKg: number | null
  restSeconds: number
  setLabel: string
}

export async function enableWorkoutPush() {
  if (!isPushSupported())
    throw new Error("Este navegador não oferece notificações em segundo plano.")
  if (!window.isSecureContext)
    throw new Error("Alarmes em segundo plano precisam de HTTPS ou localhost.")

  const permission = Notification.permission === "granted"
    ? "granted"
    : await Notification.requestPermission()
  if (permission !== "granted")
    throw new Error("Permita notificações para receber o alarme com a tela bloqueada.")

  const keyResponse = await fetch("/api/workout-push/subscription", {
    credentials: "same-origin",
    cache: "no-store",
  })
  const keyData = await keyResponse.json().catch(() => null)
  if (!keyResponse.ok || typeof keyData?.publicKey !== "string")
    throw new Error("As notificações ainda não foram configuradas no servidor.")

  const registration = await navigator.serviceWorker.ready
  const subscription = await registration.pushManager.getSubscription()
    ?? await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: decodeApplicationServerKey(keyData.publicKey),
    })
  const response = await fetch("/api/workout-push/subscription", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(subscription.toJSON()),
  })
  const data = await response.json().catch(() => null)
  if (!response.ok) throw new Error(data?.message ?? "Não foi possível ativar os alarmes.")
  return subscription
}

export async function showLockScreenSetAction(action: WorkoutLockScreenAction) {
  if (!isPushSupported() || Notification.permission !== "granted")
    throw new Error("Ative as notificações para preparar o botão da tela bloqueada.")
  const registration = await navigator.serviceWorker.ready
  const options: NotificationOptions & { actions: { action: string; title: string }[] } = {
    body: `${action.setLabel} · ${action.repetitions} repetições · ${action.loadKg === null ? "carga sem registro" : `${action.loadKg} kg`}`,
    tag: `workout-set-${action.setId}`,
    silent: true,
    requireInteraction: true,
    actions: [{ action: "complete-set", title: "Terminar série" }, { action: "open", title: "Abrir treino" }],
    data: action,
  }
  await registration.showNotification("Série em andamento", options)
}

export function dismissLockScreenSetAction(setId: string) {
  void navigator.serviceWorker.ready.then((registration) => {
    registration.active?.postMessage({ type: "close-workout-set", setId })
  }).catch(() => undefined)
}

export function dismissSessionNotifications(sessionId: string) {
  void navigator.serviceWorker.ready.then((registration) => {
    registration.active?.postMessage({ type: "close-workout-session", sessionId })
  }).catch(() => undefined)
}

export function isPushSupported() {
  return typeof window !== "undefined"
    && "Notification" in window
    && "serviceWorker" in navigator
    && "PushManager" in window
}

function decodeApplicationServerKey(value: string) {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(value.length / 4) * 4, "=")
  const raw = window.atob(padded)
  const bytes = new Uint8Array(raw.length)
  for (let index = 0; index < raw.length; index += 1) bytes[index] = raw.charCodeAt(index)
  return bytes
}
