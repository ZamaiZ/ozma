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

export type PasskeyErrorCode =
  | "not_configured"
  | "unavailable"
  | "verification_failed"
  | "challenge_expired"
  | "session_required"
  | "credential_not_found"
  | "credential_exists"
  | "limit_reached"

export type PasskeyBrowserStatus =
  | "checking"
  | "available"
  | "insecure_context"
  | "origin_not_allowed"
  | "unsupported_browser"

export type PasskeyResult<T> =
  { ok: true; data: T } | { ok: false; code: PasskeyErrorCode }

export type PasskeyChallenge = {
  challengeId: string
  expiresAt: number
  options: object
}

export type PasskeyRegistrationCredential = {
  id: string
  rawId: string
  type: "public-key"
  authenticatorAttachment?: "platform" | "cross-platform"
  clientExtensionResults: AuthenticationExtensionsClientOutputs
  response: {
    attestationObject: string
    clientDataJSON: string
    transports?: AuthenticatorTransport[]
    authenticatorData?: string
    publicKey?: string
    publicKeyAlgorithm?: number
  }
}

export type PasskeyAuthenticationCredential = {
  id: string
  rawId: string
  type: "public-key"
  authenticatorAttachment?: "platform" | "cross-platform"
  clientExtensionResults: AuthenticationExtensionsClientOutputs
  response: {
    authenticatorData: string
    clientDataJSON: string
    signature: string
    userHandle?: string | null
  }
}

export type PasskeySummary = {
  id: string
  friendlyName: string | null
  createdAt: string
  lastUsedAt: string | null
}
