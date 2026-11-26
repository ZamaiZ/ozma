export type AuthFeedbackCode =
  | "invalid_credentials"
  | "rate_limited"
  | "service_unavailable"
  | "expired_link"

export type AuthOperation = { ok: true } | { ok: false; code: AuthFeedbackCode }

export type LoginInput = { email: string; password: string }
export type RegistrationInput = {
  name: string
  email: string
  password: string
}
export type EmailOnlyInput = { email: string }
export type UpdatePasswordInput = {
  password: string
  passwordConfirmation: string
}

export type AuthenticatedUser = {
  id: string
  displayName: string | null
  email: string | null
}
