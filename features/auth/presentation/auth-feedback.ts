import type {
  AuthFeedbackCode,
  PasskeyBrowserStatus,
  PasskeyErrorCode,
} from "../application/contracts"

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

export function getPasskeyErrorMessage(code: PasskeyErrorCode) {
  switch (code) {
    case "not_configured":
      return "O acesso por chave ainda não foi ativado neste serviço. O administrador precisa habilitar Passkeys no Supabase."
    case "challenge_expired":
      return "A solicitação expirou. Inicie novamente para continuar."
    case "session_required":
      return "Sua sessão terminou. Entre novamente para gerenciar as chaves."
    case "credential_not_found":
      return "Nenhuma chave cadastrada foi encontrada para esta conta. Use sua senha ou cadastre uma chave depois de entrar."
    case "credential_exists":
      return "Esta chave já está vinculada à conta."
    case "limit_reached":
      return "Esta conta atingiu o limite de chaves de acesso. Remova uma chave antiga para adicionar outra."
    case "unavailable":
      return "O serviço de chaves de acesso está indisponível. Entre com sua senha e tente novamente mais tarde."
    case "verification_failed":
      return "Não foi possível confirmar esta chave. Tente novamente ou use sua senha."
  }
}

export function getPasskeyListErrorMessage(code: PasskeyErrorCode) {
  if (code === "not_configured") {
    return getPasskeyErrorMessage(code)
  }
  if (code === "session_required") {
    return getPasskeyErrorMessage(code)
  }
  if (code === "unavailable") {
    return getPasskeyErrorMessage(code)
  }
  return "Não foi possível carregar suas chaves de acesso. Tente novamente."
}

export function getPasskeyBrowserMessage(
  status: Exclude<PasskeyBrowserStatus, "checking" | "available">
) {
  switch (status) {
    case "insecure_context":
      return "Chaves de acesso exigem uma conexão segura. Abra o endereço HTTPS da Ozma."
    case "origin_not_allowed":
      return "Este endereço ainda não está autorizado para chaves de acesso. Abra a Ozma pelo endereço oficial."
    case "unsupported_browser":
      return "Este navegador não oferece chaves de acesso. Você ainda pode entrar com e-mail e senha."
  }
}

export function getPasskeyInteractionError(
  error: unknown,
  operation: "login" | "registration"
) {
  const name = error instanceof Error ? error.name : ""

  if (name === "SecurityError") {
    return "O navegador recusou a chave para este endereço. Confira se a origem está configurada no Supabase e tente novamente."
  }

  if (name === "NotAllowedError" || name === "AbortError") {
    return operation === "login"
      ? "Nenhuma chave foi selecionada. A solicitação pode ter sido cancelada ou não haver uma chave disponível neste dispositivo."
      : "O cadastro foi cancelado. Você pode tentar novamente quando quiser."
  }

  if (name === "NotSupportedError") {
    return "Este dispositivo não oferece um autenticador compatível. Use sua senha ou tente em outro dispositivo."
  }

  return operation === "login"
    ? "O autenticador não concluiu o acesso. Tente de novo ou use sua senha."
    : "O dispositivo não concluiu o cadastro. Confira se há bloqueio de tela configurado e tente novamente."
}
