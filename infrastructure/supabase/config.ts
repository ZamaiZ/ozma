import type { CookieOptionsWithName } from "@supabase/ssr"

const authCookieName = "ozma-auth-token"

export type SupabaseEnvironment = {
  url: string
  publishableKey: string
  siteUrl: string
}

export function getSupabaseEnvironment(): SupabaseEnvironment {
  const url = process.env.SUPABASE_URL?.trim()
  const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY?.trim()
  const vercelProductionHost = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim()
  const configuredSiteUrl =
    process.env.SITE_URL?.trim() ||
    (vercelProductionHost
      ? `https://${vercelProductionHost.replace(/^https?:\/\//i, "")}`
      : undefined)

  if (!url || !publishableKey || !configuredSiteUrl) {
    throw new Error(
      "SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY and SITE_URL or VERCEL_PROJECT_PRODUCTION_URL are required."
    )
  }

  let parsedUrl: URL
  let parsedSiteUrl: URL

  try {
    parsedUrl = new URL(url)
    parsedSiteUrl = new URL(configuredSiteUrl)
  } catch {
    throw new Error("Supabase URL and SITE_URL must be valid absolute URLs.")
  }

  if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
    throw new Error("SUPABASE_URL must use HTTP or HTTPS.")
  }

  if (
    parsedSiteUrl.protocol !== "http:" &&
    parsedSiteUrl.protocol !== "https:"
  ) {
    throw new Error("SITE_URL must use HTTP or HTTPS.")
  }

  if (
    parsedSiteUrl.pathname !== "/" ||
    parsedSiteUrl.search ||
    parsedSiteUrl.hash
  ) {
    throw new Error("SITE_URL must contain only the application origin.")
  }

  return {
    url: parsedUrl.origin,
    publishableKey,
    siteUrl: parsedSiteUrl.origin,
  }
}

export function getPasskeyAllowedOrigins() {
  const { url, siteUrl } = getSupabaseEnvironment()
  const supabaseHost = new URL(url).hostname
  const isLocalSupabase = ["localhost", "127.0.0.1", "::1"].includes(
    supabaseHost
  )

  return [isLocalSupabase ? "http://localhost:3000" : siteUrl]
}

export function getAuthCookieOptions() {
  return {
    name: authCookieName,
    path: "/",
    sameSite: "lax",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
  } satisfies CookieOptionsWithName
}

export function hasAuthSessionCookie(cookieNames: string[]) {
  return cookieNames.some(
    (name) => name === authCookieName || name.startsWith(`${authCookieName}.`)
  )
}
