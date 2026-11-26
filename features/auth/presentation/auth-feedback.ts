import type { AuthFeedbackCode } from "../application/contracts"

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
