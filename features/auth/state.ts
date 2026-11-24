import type { AuthField } from "./schema"

export type AuthFeedbackCode =
  | "invalid_credentials"
  | "rate_limited"
  | "service_unavailable"
  | "expired_link"

export type AuthFormState =
  | { status: "idle" }
  | { status: "invalid"; fieldErrors: Partial<Record<AuthField, string[]>> }
  | { status: "feedback"; code: AuthFeedbackCode }
  | { status: "confirmation"; email: string }
  | { status: "email_sent" }
  | { status: "password_updated" }

export const initialAuthFormState: AuthFormState = { status: "idle" }

export function getAuthFeedback(code: AuthFeedbackCode) {
  switch (code) {
    case "invalid_credentials":
      return {
        title: "Não foi possível entrar",
        description: "Confira seu e-mail e senha e tente novamente.",
        variant: "destructive" as const,
      }
    case "rate_limited":
      return {
        title: "Muitas tentativas",
        description: "Aguarde um pouco antes de tentar novamente.",
        variant: "warning" as const,
      }
    case "service_unavailable":
      return {
        title: "Não foi possível concluir agora",
        description: "Tente novamente em instantes.",
        variant: "destructive" as const,
      }
    case "expired_link":
      return {
        title: "Este link não está mais válido",
        description: "Solicite um novo link para continuar.",
        variant: "warning" as const,
      }
  }
}
