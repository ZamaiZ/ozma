export type RoutineErrorCode =
  | "unauthenticated"
  | "invalid"
  | "essentials_limit"
  | "date"
  | "unavailable"

/** A mensagem é exibida ao usuário: nunca inclua título, apelido ou nota. */
export class RoutineError extends Error {
  constructor(
    message: string,
    readonly code: RoutineErrorCode
  ) {
    super(message)
    this.name = "RoutineError"
  }
}

export const essentialsLimitMessage = "Você já tem 3 essenciais. Troque um."
