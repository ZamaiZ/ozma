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

export type WorkoutPushSetupStage =
  | "support"
  | "secure-context"
  | "permission"
  | "public-key"
  | "service-worker"
  | "subscription"
  | "server"
  | "local-test"

export class WorkoutPushSetupError extends Error {
  constructor(
    readonly stage: WorkoutPushSetupStage,
    message: string
  ) {
    super(message)
    this.name = "WorkoutPushSetupError"
  }
}

export type PreparedWorkoutPush = {
  registration: ServiceWorkerRegistration
  applicationServerKey: Uint8Array<ArrayBuffer>
  localSubscription: PushSubscription | null
  permission: NotificationPermission
  needsRenewal: boolean
}

const serviceWorkerTimeoutMs = 12_000

export function isPushSupported() {
  return typeof window !== "undefined"
    && "Notification" in window
    && "serviceWorker" in navigator
    && "PushManager" in window
    && typeof ServiceWorkerRegistration !== "undefined"
    && "showNotification" in ServiceWorkerRegistration.prototype
    && typeof PushManager !== "undefined"
    && "subscribe" in PushManager.prototype
}

export async function prepareWorkoutPush(): Promise<PreparedWorkoutPush> {
  if (isIosDevice() && !isStandaloneWebApp())
    throw new WorkoutPushSetupError(
      "support",
      "No iPhone ou iPad, adicione o Ozma à Tela de Início e abra pelo ícone instalado para ativar notificações."
    )
  if (!isPushSupported())
    throw new WorkoutPushSetupError("support", "Este navegador não oferece notificações em segundo plano.")
  if (!window.isSecureContext)
    throw new WorkoutPushSetupError("secure-context", "Alarmes em segundo plano precisam de HTTPS ou localhost.")

  let keyData: { publicKey?: unknown; message?: unknown } | null = null
  try {
    const keyResponse = await fetch("/api/workout-push/subscription", {
      credentials: "same-origin",
      cache: "no-store",
    })
    keyData = await keyResponse.json().catch(() => null)
    if (!keyResponse.ok || typeof keyData?.publicKey !== "string") {
      const message = typeof keyData?.message === "string"
        ? keyData.message
        : "As notificações ainda não foram configuradas no servidor."
      throw new WorkoutPushSetupError("public-key", message)
    }
  } catch (cause) {
    if (cause instanceof WorkoutPushSetupError) throw cause
    throw new WorkoutPushSetupError(
      "public-key",
      cause instanceof Error ? cause.message : "Não foi possível consultar a chave pública do servidor."
    )
  }

  let applicationServerKey: Uint8Array<ArrayBuffer>
  try {
    applicationServerKey = decodeApplicationServerKey(keyData.publicKey as string)
  } catch {
    throw new WorkoutPushSetupError("public-key", "A chave pública VAPID recebida do servidor é inválida.")
  }

  let registration: ServiceWorkerRegistration
  try {
    await navigator.serviceWorker.register("/sw.js", { scope: "/" })
    registration = await withTimeout(navigator.serviceWorker.ready, serviceWorkerTimeoutMs)
    if (!registration.active)
      throw new Error("O Service Worker ainda não está ativo.")
  } catch (cause) {
    throw new WorkoutPushSetupError(
      "service-worker",
      cause instanceof Error ? cause.message : "Não foi possível iniciar o Service Worker."
    )
  }

  let localSubscription: PushSubscription | null
  try {
    localSubscription = await registration.pushManager.getSubscription()
  } catch (cause) {
    throw new WorkoutPushSetupError(
      "subscription",
      cause instanceof Error ? cause.message : "Não foi possível consultar a inscrição deste dispositivo."
    )
  }

  const currentKey = localSubscription?.options.applicationServerKey ?? null
  const needsRenewal = Boolean(
    localSubscription && !sameApplicationServerKey(currentKey, applicationServerKey)
  )

  return {
    registration,
    applicationServerKey,
    localSubscription,
    permission: Notification.permission,
    needsRenewal,
  }
}

export async function removeStaleWorkoutPush(prepared: PreparedWorkoutPush) {
  const subscription = prepared.localSubscription
  if (!subscription || !prepared.needsRenewal) return

  let response: Response
  try {
    response = await fetch("/api/workout-push/subscription", {
      method: "DELETE",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ endpoint: subscription.endpoint }),
    })
  } catch (cause) {
    throw new WorkoutPushSetupError(
      "server",
      cause instanceof Error ? cause.message : "Não foi possível remover a inscrição antiga da conta."
    )
  }

  const data = await response.json().catch(() => null)
  if (!response.ok)
    throw new WorkoutPushSetupError(
      "server",
      typeof data?.message === "string" ? data.message : "Não foi possível remover a inscrição antiga da conta."
    )

  try {
    const removed = await subscription.unsubscribe()
    if (!removed) throw new Error("O navegador não confirmou a remoção da inscrição antiga.")
  } catch (cause) {
    throw new WorkoutPushSetupError(
      "subscription",
      cause instanceof Error ? cause.message : "Não foi possível renovar a inscrição deste dispositivo."
    )
  }
}

export async function enableWorkoutPush(prepared: PreparedWorkoutPush) {
  if (!isPushSupported())
    throw new WorkoutPushSetupError("support", "Este navegador não oferece notificações em segundo plano.")
  if (!window.isSecureContext)
    throw new WorkoutPushSetupError("secure-context", "Alarmes em segundo plano precisam de HTTPS ou localhost.")
  if (prepared.needsRenewal)
    throw new WorkoutPushSetupError("subscription", "A inscrição antiga precisa ser renovada antes de ativar os alarmes.")

  let permission: NotificationPermission = Notification.permission
  if (permission === "denied")
    throw new WorkoutPushSetupError(
      "permission",
      "As notificações estão bloqueadas. Libere-as nas permissões do navegador ou do aparelho e tente novamente."
    )

  if (permission !== "granted") {
    try {
      permission = await Notification.requestPermission()
    } catch (cause) {
      throw new WorkoutPushSetupError(
        "permission",
        cause instanceof Error ? cause.message : "O navegador não conseguiu solicitar permissão para notificações."
      )
    }
  }
  if (permission !== "granted")
    throw new WorkoutPushSetupError(
      "permission",
      "Permita notificações para receber o alarme com a tela bloqueada."
    )

  let subscription = prepared.localSubscription
  if (!subscription) {
    try {
      subscription = await prepared.registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: prepared.applicationServerKey,
      })
    } catch (cause) {
      throw new WorkoutPushSetupError(
        "subscription",
        cause instanceof Error ? cause.message : "O navegador não conseguiu criar a inscrição Push."
      )
    }
  }

  let response: Response
  try {
    response = await fetch("/api/workout-push/subscription", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(subscription.toJSON()),
    })
  } catch (cause) {
    throw new WorkoutPushSetupError(
      "server",
      cause instanceof Error ? cause.message : "Não foi possível salvar a inscrição na conta."
    )
  }

  const data = await response.json().catch(() => null)
  if (!response.ok)
    throw new WorkoutPushSetupError(
      "server",
      typeof data?.message === "string" ? data.message : "Não foi possível salvar a inscrição na conta."
    )
  return subscription
}

export async function showLocalWorkoutNotificationTest(prepared: PreparedWorkoutPush) {
  if (Notification.permission !== "granted")
    throw new WorkoutPushSetupError("permission", "Permita notificações antes de enviar o teste local.")

  try {
    const options: NotificationOptions & { renotify: boolean } = {
      body: "Esta notificação foi exibida neste dispositivo. Ela não testa a entrega do cron.",
      icon: "/brand/app-icons/pwa/dark-icon-192.png",
      badge: "/brand/app-icons/pwa/dark-icon-192.png",
      tag: "ozma-local-notification-test",
      renotify: true,
    }
    await prepared.registration.showNotification("Teste de alarme Ozma", options)
  } catch (cause) {
    throw new WorkoutPushSetupError(
      "local-test",
      cause instanceof Error ? cause.message : "O navegador não conseguiu exibir a notificação local."
    )
  }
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

function decodeApplicationServerKey(value: string) {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) throw new Error("Chave Base64URL inválida.")
  const padded = value.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(value.length / 4) * 4, "=")
  const raw = window.atob(padded)
  const bytes = new Uint8Array(raw.length)
  for (let index = 0; index < raw.length; index += 1) bytes[index] = raw.charCodeAt(index)
  if (bytes.length !== 65 || bytes[0] !== 4)
    throw new Error("A chave precisa ser uma chave pública ECDSA P-256.")
  return bytes
}

function isIosDevice() {
  if (typeof navigator === "undefined") return false
  return /iPad|iPhone|iPod/.test(navigator.userAgent)
    || (navigator.userAgent.includes("Macintosh") && navigator.maxTouchPoints > 1)
}

function isStandaloneWebApp() {
  const standaloneNavigator = navigator as Navigator & { standalone?: boolean }
  return standaloneNavigator.standalone === true
    || (typeof window.matchMedia === "function" && window.matchMedia("(display-mode: standalone)").matches)
}

function sameApplicationServerKey(current: ArrayBuffer | null, expected: Uint8Array) {
  if (!current) return false
  const currentBytes = new Uint8Array(current)
  return currentBytes.length === expected.length
    && currentBytes.every((byte, index) => byte === expected[index])
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timeout = window.setTimeout(() => reject(new Error("O Service Worker não ficou pronto a tempo.")), timeoutMs)
    promise.then(
      (value) => {
        window.clearTimeout(timeout)
        resolve(value)
      },
      (cause: unknown) => {
        window.clearTimeout(timeout)
        reject(cause)
      }
    )
  })
}
