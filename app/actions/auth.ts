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
