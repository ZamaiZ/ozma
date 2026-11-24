import "server-only"

import type { User } from "@supabase/supabase-js"

import { createSupabaseServerClient } from "@/lib/supabase/server"
import { getSupabaseEnvironment } from "@/lib/supabase/config"
import type { AuthFeedbackCode } from "./state"
import type { LoginInput, RegistrationInput, UpdatePasswordInput } from "./schema"

type AuthOperation = { ok: true } | { ok: false; code: AuthFeedbackCode }

function isRateLimited(error: { code?: string; message: string; status?: number }) {
  const code = error.code?.toLowerCase() ?? ""
  const message = error.message.toLowerCase()
  return (
    error.status === 429 ||
    code.includes("rate") ||
    message.includes("rate limit") ||
    message.includes("too many")
  )
}

function mapAuthError(error: { code?: string; message: string; status?: number }): AuthFeedbackCode {
  if (isRateLimited(error)) return "rate_limited"

  const code = error.code?.toLowerCase() ?? ""
  const message = error.message.toLowerCase()
  if (
    code.includes("invalid_credentials") ||
    code.includes("email_not_confirmed") ||
    message.includes("invalid login credentials") ||
    message.includes("email not confirmed")
  ) {
    return "invalid_credentials"
  }

  if (
    message.includes("network") ||
    message.includes("fetch failed") ||
    message.includes("timeout")
  ) {
    return "service_unavailable"
  }

  return "service_unavailable"
}

function isExistingAccount(error: { code?: string; message: string }) {
  const code = error.code?.toLowerCase() ?? ""
  const message = error.message.toLowerCase()
  return (
    code.includes("user_already_exists") ||
    message.includes("user already registered") ||
    message.includes("already been registered")
  )
}

function getAuthCallbackUrl(next?: "/reset-password") {
  const { siteUrl } = getSupabaseEnvironment()
  const callbackUrl = new URL("/auth/callback", siteUrl)
  if (next) callbackUrl.searchParams.set("next", next)
  return callbackUrl.toString()
}

export async function hasValidSession() {
  try {
    const supabase = await createSupabaseServerClient()
    const { data, error } = await supabase.auth.getClaims()
    return !error && typeof data?.claims?.sub === "string"
  } catch {
    return false
  }
}

export async function getAuthenticatedUser(): Promise<User | null> {
  try {
    const supabase = await createSupabaseServerClient()
    const { data: claimsData, error: claimsError } = await supabase.auth.getClaims()
    const subject = claimsData?.claims?.sub
    if (claimsError || typeof subject !== "string") return null

    const { data, error } = await supabase.auth.getUser()
    if (error || !data.user || data.user.id !== subject) return null
    return data.user
  } catch {
    return null
  }
}

export async function signInUser(input: LoginInput): Promise<AuthOperation> {
  try {
    const supabase = await createSupabaseServerClient()
    const { error } = await supabase.auth.signInWithPassword({
      email: input.email,
      password: input.password,
    })
    return error ? { ok: false, code: mapAuthError(error) } : { ok: true }
  } catch {
    return { ok: false, code: "service_unavailable" }
  }
}

export async function registerUser(input: RegistrationInput): Promise<AuthOperation & { hasSession?: boolean }> {
  try {
    const supabase = await createSupabaseServerClient()
    const { data, error } = await supabase.auth.signUp({
      email: input.email,
      password: input.password,
      options: {
        data: { display_name: input.name },
        emailRedirectTo: getAuthCallbackUrl(),
      },
    })

    if (error) {
      if (isExistingAccount(error)) return { ok: true, hasSession: false }
      return { ok: false, code: mapAuthError(error) }
    }

    if (!data.user) return { ok: false, code: "service_unavailable" }
    return { ok: true, hasSession: Boolean(data.session) }
  } catch {
    return { ok: false, code: "service_unavailable" }
  }
}

export async function resendSignupConfirmation(email: string): Promise<AuthOperation> {
  try {
    const supabase = await createSupabaseServerClient()
    await supabase.auth.resend({
      type: "signup",
      email,
      options: { emailRedirectTo: getAuthCallbackUrl() },
    })
    // Keep the response identical for existing, unconfirmed and unknown accounts.
    return { ok: true }
  } catch {
    return { ok: false, code: "service_unavailable" }
  }
}

export async function requestPasswordReset(email: string): Promise<AuthOperation> {
  try {
    const supabase = await createSupabaseServerClient()
    await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: getAuthCallbackUrl("/reset-password"),
    })
    // Keep the response identical for existing and unknown accounts.
    return { ok: true }
  } catch {
    return { ok: false, code: "service_unavailable" }
  }
}

export async function updateUserPassword(input: UpdatePasswordInput): Promise<AuthOperation> {
  try {
    const supabase = await createSupabaseServerClient()
    const { data: claimsData, error: claimsError } = await supabase.auth.getClaims()
    if (claimsError || typeof claimsData?.claims?.sub !== "string") {
      return { ok: false, code: "expired_link" }
    }

    const { error } = await supabase.auth.updateUser({ password: input.password })
    if (error) return { ok: false, code: mapAuthError(error) }

    await supabase.auth.signOut({ scope: "local" })
    return { ok: true }
  } catch {
    return { ok: false, code: "service_unavailable" }
  }
}

export async function signOutUser(): Promise<AuthOperation> {
  try {
    const supabase = await createSupabaseServerClient()
    const { error } = await supabase.auth.signOut({ scope: "local" })
    return error ? { ok: false, code: mapAuthError(error) } : { ok: true }
  } catch {
    return { ok: false, code: "service_unavailable" }
  }
}
