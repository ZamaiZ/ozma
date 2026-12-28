import type { ActionResult } from "../application/contracts"

type Action = (input: never) => Promise<ActionResult<unknown>>

/**
 * Sem rede, a chamada de uma Server Action rejeita e derrubaria a tela.
 * Aqui ela vira o mesmo `{ ok: false }` que as telas já tratam.
 */
export function safeActions<Actions extends Record<string, Action>>(
  actions: Actions
): Actions {
  return Object.fromEntries(
    Object.entries(actions).map(([name, action]) => [
      name,
      async (input: never) => {
        try {
          return await action(input)
        } catch {
          return {
            ok: false,
            message: "Não deu certo. Confira a conexão e tente de novo.",
          }
        }
      },
    ])
  ) as Actions
}
