import "server-only"

import { createSupabaseServerClient } from "@/infrastructure/supabase/server"
import { getSupabaseEnvironment } from "@/infrastructure/supabase/config"
import { logServerDiagnostic } from "@/infrastructure/diagnostics/server"
import type {
  AuthenticatedUser,
  AuthFeedbackCode,
  AuthOperation,
  EmailOnlyInput,
  LoginInput,
  PasskeyAuthenticationCredential,
  PasskeyChallenge,
  PasskeyErrorCode,
  PasskeyRegistrationCredential,
  PasskeyResult,
  PasskeySummary,
  RegistrationInput,
  UpdatePasswordInput,
} from "../../application/contracts"
import type { AuthProvider } from "../../application/ports/auth-provider"

type ProviderError = { code?: string; message: string; status?: number }

function logAuthProviderFailure(operation: string, error: unknown) {
  logServerDiagnostic(
    {
      area: "auth",
      route: "/server-actions/auth",
      stage: `supabase.auth.${operation}`,
      action: "provider",
      operation: `auth_${operation}`,
      entity: "authentication",
    },
    error
  )
}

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

function mapAuthError(error: ProviderError, operation: string): AuthFeedbackCode {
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

  logAuthProviderFailure(operation, error)
  return "service_unavailable"
}

function mapPasskeyError(error: ProviderError, operation: string): PasskeyErrorCode {
  const code = error.code?.toLowerCase() ?? ""
  const message = error.message.toLowerCase()

  if (code.includes("too_many_passkeys")) return "limit_reached"
  if (code.includes("credential_exists")) return "credential_exists"
  if (code.includes("credential_not_found")) return "credential_not_found"

  if (
    code.includes("challenge_expired") ||
    code.includes("challenge_not_found")
  ) {
    return "challenge_expired"
  }

  if (
    error.status === 401 ||
    code.includes("session_missing") ||
    message.includes("session missing")
  ) {
    return "session_required"
  }

  if (
    code.includes("passkey_disabled") ||
    message.includes("passkey authentication is not enabled")
  ) {
    logAuthProviderFailure(operation, error)
    return "not_configured"
  }

  if (
    code.includes("not_supported") ||
    error.status === 429 ||
    (typeof error.status === "number" && error.status >= 500) ||
    message.includes("browser does not support webauthn") ||
    message.includes("network")
  ) {
    logAuthProviderFailure(operation, error)
    return "unavailable"
  }

  return "verification_failed"
}

function mapPasskeySummary(passkey: {
  id: string
  friendly_name?: string
  created_at: string
  last_used_at?: string
}): PasskeySummary {
  return {
    id: passkey.id,
    friendlyName: passkey.friendly_name?.trim() || null,
    createdAt: passkey.created_at,
    lastUsedAt: passkey.last_used_at ?? null,
  }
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
  let supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>
  try {
    supabase = await createSupabaseServerClient()
  } catch (error) {
    logAuthProviderFailure("supabase_client.init", error)
    throw error
  }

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
        return error ? { ok: false, code: mapAuthError(error, "sign_in") } : { ok: true }
      } catch (error) {
        logAuthProviderFailure("sign_in.throw", error)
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
          return { ok: false, code: mapAuthError(error, "register") }
        }

        if (!data.user) return { ok: false, code: "service_unavailable" }
        return { ok: true, hasSession: Boolean(data.session) }
      } catch (error) {
        logAuthProviderFailure("register.throw", error)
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
      } catch (error) {
        logAuthProviderFailure("resend_confirmation.throw", error)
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
      } catch (error) {
        logAuthProviderFailure("request_password_reset.throw", error)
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
        if (error) return { ok: false, code: mapAuthError(error, "update_password") }

        await supabase.auth.signOut({ scope: "local" })
        return { ok: true }
      } catch (error) {
        logAuthProviderFailure("update_password.throw", error)
        return { ok: false, code: "service_unavailable" }
      }
    },

    async signOut(): Promise<AuthOperation> {
      try {
        const { error } = await supabase.auth.signOut({ scope: "local" })
        return error ? { ok: false, code: mapAuthError(error, "sign_out") } : { ok: true }
      } catch (error) {
        logAuthProviderFailure("sign_out.throw", error)
        return { ok: false, code: "service_unavailable" }
      }
    },

    async startPasskeyAuthentication(): Promise<
      PasskeyResult<PasskeyChallenge>
    > {
      try {
        const { data, error } =
          await supabase.auth.passkey.startAuthentication()
        if (error) return { ok: false, code: mapPasskeyError(error, "passkey.start_authentication") }
        if (!data) return { ok: false, code: "unavailable" }

        return {
          ok: true,
          data: {
            challengeId: data.challenge_id,
            expiresAt: data.expires_at,
            options: data.options,
          },
        }
      } catch (error) {
        logAuthProviderFailure("passkey.start_authentication.throw", error)
        return { ok: false, code: "unavailable" }
      }
    },

    async verifyPasskeyAuthentication(input: {
      challengeId: string
      credential: PasskeyAuthenticationCredential
    }): Promise<PasskeyResult<AuthenticatedUser>> {
      try {
        const { data, error } =
          await supabase.auth.passkey.verifyAuthentication({
            challengeId: input.challengeId,
            credential: {
              ...input.credential,
              response: {
                ...input.credential.response,
                userHandle: input.credential.response.userHandle ?? undefined,
              },
            },
          })

        if (error) return { ok: false, code: mapPasskeyError(error, "passkey.verify_authentication") }
        if (!data?.user || !data.session) {
          return { ok: false, code: "verification_failed" }
        }

        const displayName = data.user.user_metadata?.display_name
        return {
          ok: true,
          data: {
            id: data.user.id,
            displayName:
              typeof displayName === "string" && displayName.trim()
                ? displayName.trim()
                : null,
            email: data.user.email ?? null,
          },
        }
      } catch (error) {
        logAuthProviderFailure("passkey.verify_authentication.throw", error)
        return { ok: false, code: "verification_failed" }
      }
    },

    async startPasskeyRegistration(): Promise<PasskeyResult<PasskeyChallenge>> {
      try {
        const { data, error } = await supabase.auth.passkey.startRegistration()
        if (error) return { ok: false, code: mapPasskeyError(error, "passkey.start_registration") }
        if (!data) return { ok: false, code: "unavailable" }

        return {
          ok: true,
          data: {
            challengeId: data.challenge_id,
            expiresAt: data.expires_at,
            options: data.options,
          },
        }
      } catch (error) {
        logAuthProviderFailure("passkey.start_registration.throw", error)
        return { ok: false, code: "unavailable" }
      }
    },

    async verifyPasskeyRegistration(input: {
      challengeId: string
      credential: PasskeyRegistrationCredential
    }): Promise<PasskeyResult<PasskeySummary>> {
      try {
        const { data, error } = await supabase.auth.passkey.verifyRegistration({
          challengeId: input.challengeId,
          credential: input.credential,
        })
        if (error) return { ok: false, code: mapPasskeyError(error, "passkey.verify_registration") }
        if (!data) return { ok: false, code: "verification_failed" }

        return { ok: true, data: mapPasskeySummary(data) }
      } catch (error) {
        logAuthProviderFailure("passkey.verify_registration.throw", error)
        return { ok: false, code: "verification_failed" }
      }
    },

    async listPasskeys(): Promise<PasskeyResult<PasskeySummary[]>> {
      try {
        const { data, error } = await supabase.auth.passkey.list()
        if (error) return { ok: false, code: mapPasskeyError(error, "passkey.list") }
        return { ok: true, data: (data ?? []).map(mapPasskeySummary) }
      } catch (error) {
        logAuthProviderFailure("passkey.list.throw", error)
        return { ok: false, code: "unavailable" }
      }
    },

    async renamePasskey(input: {
      passkeyId: string
      friendlyName: string
    }): Promise<PasskeyResult<PasskeySummary>> {
      try {
        const { data, error } = await supabase.auth.passkey.update({
          passkeyId: input.passkeyId,
          friendlyName: input.friendlyName,
        })
        if (error) return { ok: false, code: mapPasskeyError(error, "passkey.rename") }
        if (!data) return { ok: false, code: "verification_failed" }

        return { ok: true, data: mapPasskeySummary(data) }
      } catch (error) {
        logAuthProviderFailure("passkey.rename.throw", error)
        return { ok: false, code: "verification_failed" }
      }
    },

    async removePasskey(input: {
      passkeyId: string
    }): Promise<PasskeyResult<null>> {
      try {
        const { error } = await supabase.auth.passkey.delete({
          passkeyId: input.passkeyId,
        })
        return error
          ? { ok: false, code: mapPasskeyError(error, "passkey.remove") }
          : { ok: true, data: null }
      } catch (error) {
        logAuthProviderFailure("passkey.remove.throw", error)
        return { ok: false, code: "verification_failed" }
      }
    },
  }
}
