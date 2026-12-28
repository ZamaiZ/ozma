import "server-only"

import { randomUUID } from "node:crypto"

export type DiagnosticContext = {
  area: "catalog" | "workout" | "auth" | "realtime" | "routine"
  route: string
  stage: string
  action?: string
  phase?: string
  operation?: string
  entity?: string
  rpc?: string
  operationId?: string
  durationMs?: number
}

export type DiagnosticReference = {
  diagnosticId: string
  diagnosticStage: string
  diagnosticOperation?: string
  diagnosticCode?: string
  diagnosticCategory: string
  diagnosticCause?: string
  diagnosticReference?: string
}

const sqlStatePattern = /^[0-9A-Z]{5}$/
const operationIdPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function recordOf(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : {}
}

function safeText(value: unknown, limit = 500) {
  if (typeof value !== "string") return undefined
  return value
    .replace(/[\u0000-\u001f\u007f-\u009f]/g, " ")
    .replace(/\bBearer\s+[^\s,;]+/gi, "Bearer [REDACTED]")
    .replace(/(?:https?|postgres(?:ql)?:\/\/)[^\s'"<>]+/gi, "[URL REDACTED]")
    .replace(/\beyJ[a-zA-Z0-9_-]{8,}\.[a-zA-Z0-9_-]{8,}\.[a-zA-Z0-9_-]{8,}\b/g, "[JWT REDACTED]")
    .replace(/\bsb_(?:publishable|secret)_[a-zA-Z0-9_-]+\b/g, "[SUPABASE KEY REDACTED]")
    .replace(/\b(password|secret|token|api[_-]?key|authorization|signature|service[_-]?role|supabase_(?:publishable|secret)_key)\s*[:=]\s*[^\s,;]+/gi, "$1=[REDACTED]")
    .replace(/Key \(([^)]+)\)=\([^)]+\) already exists\./gi, "Key ($1) already exists.")
    .replace(/(invalid input syntax for type [^:]+:\s*)"[^"]*"/gi, "$1[REDACTED]")
    .slice(0, limit)
}

function supabaseTarget() {
  const rawUrl = process.env.SUPABASE_URL?.trim()
  const rawSiteUrl =
    process.env.SITE_URL?.trim() ||
    process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim()
  let host: string | undefined
  let siteHost: string | undefined
  let port: string | undefined
  let projectRef: string | undefined

  if (rawUrl) {
    try {
      const parsed = new URL(rawUrl)
      host = parsed.hostname
      port = parsed.port || undefined
      projectRef = host.match(/^([a-z0-9-]+)\.supabase\.co$/i)?.[1]
    } catch {
      // Keep only the fact that configuration was present; never log its raw value.
    }
  }
  if (rawSiteUrl) {
    try {
      const normalizedSiteUrl = /^https?:\/\//i.test(rawSiteUrl)
        ? rawSiteUrl
        : `https://${rawSiteUrl}`
      siteHost = new URL(normalizedSiteUrl).hostname
    } catch {
      // Log only whether a site origin exists when it cannot be parsed.
    }
  }

  return {
    deploymentEnvironment:
      process.env.VERCEL_ENV?.trim() || process.env.NODE_ENV || "unknown",
    supabaseHost: host,
    siteHost,
    ...(port ? { supabasePort: port } : {}),
    ...(projectRef ? { supabaseProjectRef: projectRef } : {}),
    supabaseUrlConfigured: Boolean(rawUrl),
    siteUrlConfigured: Boolean(rawSiteUrl),
    vercelProductionHostConfigured: Boolean(
      process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim()
    ),
    publishableKeyConfigured: Boolean(process.env.SUPABASE_PUBLISHABLE_KEY?.trim()),
    storageServerKeyConfigured: Boolean(
      process.env.SUPABASE_SECRET_KEY?.trim() ||
        process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
    ),
  }
}

function classifyFailure(
  code: string | undefined,
  status: number | undefined,
  message: string | undefined,
  stage: string,
  errorName: string | undefined
) {
  if (code === "42501") return "database_permission"
  if (
    code?.toLowerCase().includes("passkey_disabled") ||
    (message && /passkey authentication is not enabled/i.test(message))
  ) return "configuration"
  if (code === "42P01")
    return message && /missing FROM-clause entry for table/i.test(message)
      ? "database_query"
      : "database_schema"
  if (["42703", "42704", "42883"].includes(code ?? "")) return "database_schema"
  if (code?.startsWith("42")) return "database_query"
  if (code?.startsWith("08")) return "database_connection"
  if (code?.startsWith("28") || status === 401 || status === 403) return "auth_or_project_config"
  if (code?.startsWith("PGRST")) return "postgrest"
  if (
    stage === "storage_configuration" ||
    stage === "storage_client.init" ||
    stage === "supabase_client.init"
  )
    return "configuration"
  if (
    message &&
    /SUPABASE_URL|SUPABASE_PUBLISHABLE_KEY|SITE_URL|VERCEL_PROJECT_PRODUCTION_URL|absolute URL/i.test(message)
  )
    return "configuration"
  if (
    (message && /fetch failed|network|ECONNREFUSED|ECONNRESET|ETIMEDOUT|EAI_AGAIN|ENOTFOUND|UND_ERR_CONNECT_TIMEOUT|UND_ERR_HEADERS_TIMEOUT/i.test(message)) ||
    (errorName && /FetchError|AbortError|NetworkError/i.test(errorName))
  )
    return "network"
  if (code && sqlStatePattern.test(code)) return "database_error"
  return "application_or_upstream"
}

export function logServerDiagnostic(
  context: DiagnosticContext,
  error?: unknown
): DiagnosticReference {
  const diagnosticId = randomUUID()
  const details = recordOf(error)
  const code = typeof details.code === "string" ? details.code : undefined
  const diagnosticCode = code && sqlStatePattern.test(code) ? code : undefined
  const providerCode = code && /^[a-zA-Z0-9_-]{1,40}$/.test(code) ? code : undefined
  const rawStatus = details.status ?? details.statusCode
  const status =
    typeof rawStatus === "number" &&
    Number.isInteger(rawStatus) &&
    rawStatus >= 100 &&
    rawStatus <= 599
      ? rawStatus
      : undefined
  const message = safeText(details.message ?? (error instanceof Error ? error.message : undefined))
  const errorName =
    typeof details.name === "string"
      ? safeText(details.name, 80)
      : error instanceof Error
        ? safeText(error.name, 80)
        : undefined
  const keepMessage =
    !/^(upload_|catalog_cleanup_|catalog_media\.|storage\.|postgrest\.catalog_verified_uploads\.|delete_media_cleanup)/.test(
      context.stage
    ) &&
    !(
      context.area === "catalog" &&
      ["/api/catalog/upload", "/api/catalog/media", "/api/catalog/cleanup"].includes(
        context.route
      )
    )
  const missingRelation =
    diagnosticCode === "42P01" && message
      ? message.match(/relation\s+"([^"\r\n]{1,160})"\s+does not exist/i)?.[1]
      : undefined
  const missingFromReference =
    diagnosticCode === "42P01" && message
      ? message.match(/missing FROM-clause entry for table\s+"([^"\r\n]{1,160})"/i)?.[1]
      : undefined
  const safeRelation =
    missingRelation && /^[a-zA-Z0-9_$.]+$/.test(missingRelation)
      ? missingRelation
      : undefined
  const safeFromReference =
    missingFromReference && /^[a-zA-Z0-9_$.]+$/.test(missingFromReference)
      ? missingFromReference
      : undefined
  const databaseIssue = safeFromReference
    ? "invalid_from_clause_reference"
    : safeRelation
      ? "missing_relation"
      : diagnosticCode === "42P01"
        ? "undefined_relation"
        : undefined
  const category = classifyFailure(
    diagnosticCode ?? code,
    status,
    message,
    context.stage,
    errorName
  )

  console.error(
    JSON.stringify({
      level: "error",
      event: "request_diagnostic",
      diagnosticId,
      area: context.area,
      route: context.route,
      stage: context.stage,
      ...(context.action ? { action: context.action } : {}),
      ...(context.phase ? { phase: context.phase } : {}),
      ...(context.operation ? { operation: context.operation } : {}),
      ...(context.entity ? { entity: context.entity } : {}),
      ...(context.rpc ? { rpc: context.rpc } : {}),
      ...(context.operationId && operationIdPattern.test(context.operationId)
        ? { operationId: context.operationId }
        : {}),
      ...(typeof context.durationMs === "number" &&
      Number.isFinite(context.durationMs)
        ? { durationMs: Math.max(0, Math.round(context.durationMs)) }
        : {}),
      ...supabaseTarget(),
      category,
      ...(databaseIssue ? { databaseIssue } : {}),
      ...(diagnosticCode ? { diagnosticCode } : {}),
      ...(providerCode && providerCode !== diagnosticCode ? { providerCode } : {}),
      ...(status ? { upstreamStatus: status } : {}),
      ...(errorName ? { errorName } : {}),
      ...(message && keepMessage ? { errorMessage: message } : {}),
      ...(safeRelation ? { missingRelation: safeRelation } : {}),
      ...(safeFromReference ? { databaseReference: safeFromReference } : {}),
    })
  )

  return {
    diagnosticId,
    diagnosticStage: context.stage,
    ...(context.operation ? { diagnosticOperation: context.operation } : {}),
    ...(diagnosticCode ? { diagnosticCode } : {}),
    diagnosticCategory: category,
    ...(databaseIssue ? { diagnosticCause: databaseIssue } : {}),
    ...(safeFromReference
      ? { diagnosticReference: safeFromReference }
      : safeRelation
        ? { diagnosticReference: safeRelation }
        : {}),
  }
}
