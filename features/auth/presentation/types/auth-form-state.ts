import type { AuthFeedbackCode } from "@/features/auth/application/contracts"

export type AuthField = "name" | "email" | "password" | "passwordConfirmation"

export type AuthFormState =
  | { status: "idle" }
  | { status: "invalid"; fieldErrors: Partial<Record<AuthField, string[]>> }
  | { status: "feedback"; code: AuthFeedbackCode }
  | { status: "confirmation"; email: string }
  | { status: "email_sent" }
  | { status: "password_updated" }

export const initialAuthFormState: AuthFormState = { status: "idle" }
