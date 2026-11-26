"use server"

import { redirect } from "next/navigation"

import { getAuthService } from "@/app/_composition/auth"
import {
  emailOnlySchema,
  loginSchema,
  registrationSchema,
  updatePasswordSchema,
} from "@/features/auth/validation/schema"
import type {
  AuthField,
  AuthFormState,
} from "@/features/auth/presentation/types/auth-form-state"
import type {
  PasskeyChallenge,
  PasskeyResult,
  PasskeySummary,
} from "@/features/auth/application/contracts"
import {
  passkeyAuthenticationInputSchema,
  passkeyIdSchema,
  passkeyRegistrationInputSchema,
  passkeyRenameSchema,
} from "@/features/auth/validation/passkey-schema"

function getFormString(formData: FormData, key: string) {
  const value = formData.get(key)
  return typeof value === "string" ? value : ""
}

function toFieldErrors(
  issues: ReadonlyArray<{ path: readonly PropertyKey[]; message: string }>
): Partial<Record<AuthField, string[]>> {
  const fieldErrors: Partial<Record<AuthField, string[]>> = {}
  const allowedFields: AuthField[] = [
    "name",
    "email",
    "password",
    "passwordConfirmation",
  ]

  for (const issue of issues) {
    const field = issue.path[0]
    if (
      typeof field !== "string" ||
      !allowedFields.includes(field as AuthField)
    ) {
      continue
    }

    const knownField = field as AuthField
    fieldErrors[knownField] ??= []
    fieldErrors[knownField]?.push(issue.message)
  }

  return fieldErrors
}

export async function loginAction(
  _previousState: AuthFormState,
  formData: FormData
): Promise<AuthFormState> {
  const parsed = loginSchema.safeParse({
    email: getFormString(formData, "email"),
    password: getFormString(formData, "password"),
  })

  if (!parsed.success) {
    return {
      status: "invalid",
      fieldErrors: toFieldErrors(parsed.error.issues),
    }
  }

  const auth = await getAuthService()
  const result = await auth.signIn(parsed.data)
  if (!result.ok) return { status: "feedback", code: result.code }
  redirect("/")
}

export async function registerAction(
  _previousState: AuthFormState,
  formData: FormData
): Promise<AuthFormState> {
  const parsed = registrationSchema.safeParse({
    name: getFormString(formData, "name"),
    email: getFormString(formData, "email"),
    password: getFormString(formData, "password"),
  })

  if (!parsed.success) {
    return {
      status: "invalid",
      fieldErrors: toFieldErrors(parsed.error.issues),
    }
  }

  const auth = await getAuthService()
  const result = await auth.register(parsed.data)
  if (!result.ok) return { status: "feedback", code: result.code }
  if (result.hasSession) redirect("/")

  return { status: "confirmation", email: parsed.data.email }
}

export async function resendConfirmationAction(
  _previousState: AuthFormState,
  formData: FormData
): Promise<AuthFormState> {
  const parsed = emailOnlySchema.safeParse({
    email: getFormString(formData, "email"),
  })

  if (!parsed.success) {
    return {
      status: "invalid",
      fieldErrors: toFieldErrors(parsed.error.issues),
    }
  }

  const auth = await getAuthService()
  const result = await auth.resendConfirmation(parsed.data)
  if (!result.ok) return { status: "feedback", code: result.code }
  return { status: "confirmation", email: parsed.data.email }
}

export async function requestPasswordResetAction(
  _previousState: AuthFormState,
  formData: FormData
): Promise<AuthFormState> {
  const parsed = emailOnlySchema.safeParse({
    email: getFormString(formData, "email"),
  })

  if (!parsed.success) {
    return {
      status: "invalid",
      fieldErrors: toFieldErrors(parsed.error.issues),
    }
  }

  const auth = await getAuthService()
  const result = await auth.requestPasswordReset(parsed.data)
  if (!result.ok) return { status: "feedback", code: result.code }
  return { status: "email_sent" }
}

export async function updatePasswordAction(
  _previousState: AuthFormState,
  formData: FormData
): Promise<AuthFormState> {
  const parsed = updatePasswordSchema.safeParse({
    password: getFormString(formData, "password"),
    passwordConfirmation: getFormString(formData, "passwordConfirmation"),
  })

  if (!parsed.success) {
    return {
      status: "invalid",
      fieldErrors: toFieldErrors(parsed.error.issues),
    }
  }

  const auth = await getAuthService()
  const result = await auth.updatePassword(parsed.data)
  if (!result.ok) return { status: "feedback", code: result.code }
  return { status: "password_updated" }
}

export async function logoutAction(
  _previousState: AuthFormState,
  _formData: FormData
): Promise<AuthFormState> {
  const auth = await getAuthService()
  const result = await auth.signOut()
  if (!result.ok) return { status: "feedback", code: result.code }
  redirect("/login")
}

export async function startPasskeyAuthenticationAction(): Promise<
  PasskeyResult<PasskeyChallenge>
> {
  const auth = await getAuthService()
  return auth.startPasskeyAuthentication()
}

export async function verifyPasskeyAuthenticationAction(
  input: unknown
): Promise<PasskeyResult<null>> {
  const parsed = passkeyAuthenticationInputSchema.safeParse(input)
  if (!parsed.success) return { ok: false, code: "verification_failed" }

  const auth = await getAuthService()
  const result = await auth.verifyPasskeyAuthentication(parsed.data)
  if (!result.ok) return result
  redirect("/")
}

export async function startPasskeyRegistrationAction(): Promise<
  PasskeyResult<PasskeyChallenge>
> {
  const auth = await getAuthService()
  if (!(await auth.hasValidSession())) {
    return { ok: false, code: "session_required" }
  }
  return auth.startPasskeyRegistration()
}

export async function verifyPasskeyRegistrationAction(
  input: unknown
): Promise<PasskeyResult<PasskeySummary>> {
  const parsed = passkeyRegistrationInputSchema.safeParse(input)
  if (!parsed.success) return { ok: false, code: "verification_failed" }

  const auth = await getAuthService()
  if (!(await auth.hasValidSession())) {
    return { ok: false, code: "session_required" }
  }
  return auth.verifyPasskeyRegistration(parsed.data)
}

export async function listPasskeysAction(): Promise<
  PasskeyResult<PasskeySummary[]>
> {
  const auth = await getAuthService()
  if (!(await auth.hasValidSession())) {
    return { ok: false, code: "session_required" }
  }
  return auth.listPasskeys()
}

export async function renamePasskeyAction(
  input: unknown
): Promise<PasskeyResult<PasskeySummary>> {
  const parsed = passkeyRenameSchema.safeParse(input)
  if (!parsed.success) return { ok: false, code: "verification_failed" }

  const auth = await getAuthService()
  if (!(await auth.hasValidSession())) {
    return { ok: false, code: "session_required" }
  }
  return auth.renamePasskey(parsed.data)
}

export async function removePasskeyAction(
  input: unknown
): Promise<PasskeyResult<null>> {
  const parsed = passkeyIdSchema.safeParse(input)
  if (!parsed.success) return { ok: false, code: "verification_failed" }

  const auth = await getAuthService()
  if (!(await auth.hasValidSession())) {
    return { ok: false, code: "session_required" }
  }
  return auth.removePasskey({ passkeyId: parsed.data })
}
