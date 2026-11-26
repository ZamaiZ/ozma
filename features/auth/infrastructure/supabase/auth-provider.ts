import "server-only"

import { createSupabaseServerClient } from "@/infrastructure/supabase/server"
import { getSupabaseEnvironment } from "@/infrastructure/supabase/config"
import type {
  AuthenticatedUser,
  AuthFeedbackCode,
  AuthOperation,
  EmailOnlyInput,
  LoginInput,
  RegistrationInput,
  UpdatePasswordInput,
} from "../../application/contracts"
import type { AuthProvider } from "../../application/ports/auth-provider"

type ProviderError = { code?: string; message: string; status?: number }

function isRateLimited(error: ProviderError) {
  const code = error.code?.toLowerCase() ?? ""
  const message = error.message.toLowerCase()
  return (
    error.status === 429 ||
    code.includes("rate") ||
    message.includes("rate limit") ||
    message.includes("too many")
  )
}

function mapAuthError(error: ProviderError): AuthFeedbackCode {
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

export async function createSupabaseAuthProvider(): Promise<AuthProvider> {
  const supabase = await createSupabaseServerClient()

  return {
    async hasValidSession() {
      try {
        const { data, error } = await supabase.auth.getClaims()
        return !error && typeof data?.claims?.sub === "string"
      } catch {
        return false
      }
    },

    async getAuthenticatedUser(): Promise<AuthenticatedUser | null> {
      try {
        const { data: claimsData, error: claimsError } =
          await supabase.auth.getClaims()
        const subject = claimsData?.claims?.sub
        if (claimsError || typeof subject !== "string") return null

        const { data, error } = await supabase.auth.getUser()
        if (error || !data.user || data.user.id !== subject) return null

        const displayName = data.user.user_metadata?.display_name
        return {
          id: data.user.id,
          displayName:
            typeof displayName === "string" && displayName.trim()
              ? displayName.trim()
              : null,
          email: data.user.email ?? null,
        }
      } catch {
        return null
      }
    },

    async signIn(input: LoginInput): Promise<AuthOperation> {
      try {
        const { error } = await supabase.auth.signInWithPassword(input)
        return error ? { ok: false, code: mapAuthError(error) } : { ok: true }
      } catch {
        return { ok: false, code: "service_unavailable" }
      }
    },

    async register(
      input: RegistrationInput
    ): Promise<AuthOperation & { hasSession?: boolean }> {
      try {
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
    },

    async resendConfirmation(input: EmailOnlyInput): Promise<AuthOperation> {
      try {
        await supabase.auth.resend({
          type: "signup",
          email: input.email,
          options: { emailRedirectTo: getAuthCallbackUrl() },
        })
        // Keep the response identical for existing, unconfirmed and unknown accounts.
        return { ok: true }
      } catch {
        return { ok: false, code: "service_unavailable" }
      }
    },

    async requestPasswordReset(input: EmailOnlyInput): Promise<AuthOperation> {
      try {
        await supabase.auth.resetPasswordForEmail(input.email, {
          redirectTo: getAuthCallbackUrl("/reset-password"),
        })
        // Keep the response identical for existing and unknown accounts.
        return { ok: true }
      } catch {
        return { ok: false, code: "service_unavailable" }
      }
    },

    async updatePassword(input: UpdatePasswordInput): Promise<AuthOperation> {
      try {
        const { data: claimsData, error: claimsError } =
          await supabase.auth.getClaims()
        if (claimsError || typeof claimsData?.claims?.sub !== "string") {
          return { ok: false, code: "expired_link" }
        }

        const { error } = await supabase.auth.updateUser({
          password: input.password,
        })
        if (error) return { ok: false, code: mapAuthError(error) }

        await supabase.auth.signOut({ scope: "local" })
        return { ok: true }
      } catch {
        return { ok: false, code: "service_unavailable" }
      }
    },

    async signOut(): Promise<AuthOperation> {
      try {
        const { error } = await supabase.auth.signOut({ scope: "local" })
        return error ? { ok: false, code: mapAuthError(error) } : { ok: true }
      } catch {
        return { ok: false, code: "service_unavailable" }
      }
    },
  }
}
