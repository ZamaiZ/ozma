/** O que um erro de autenticação traz de útil, sem depender de quem autentica. */
export type AuthFailure = { code?: string; status?: number; name?: string; message: string }

/** Mensagem em português para os erros de autenticação. */
export function authMessage(e: AuthFailure): string {
  // o gatilho `guard_signup` chega como erro 500 do banco, que o cliente classifica como falha de rede
  if (e.message.includes('Database error saving new user')) return 'Este e-mail não tem permissão para criar a conta.'
  if (e.status === 429) return 'Muitas tentativas. Aguarde um instante e tente de novo.'
  if (e.name === 'AuthRetryableFetchError') return 'Sem conexão. Verifique a internet e tente de novo.'
  if (e.code === 'invalid_credentials') return 'E-mail ou senha incorretos.'
  if (e.code === 'signup_disabled') return 'O cadastro está encerrado.'
  if (e.code === 'email_not_confirmed') return 'Confirme o e-mail antes de entrar.'
  if (e.code === 'user_already_exists') return 'Já existe uma conta com este e-mail.'
  if (e.code === 'same_password') return 'A nova senha precisa ser diferente da anterior.'
  if (e.code === 'weak_password') return 'Senha fraca. Use pelo menos 8 caracteres.'
  return 'Não foi possível concluir. Tente de novo.'
}

/** `null` quando a pessoa só cancelou: não há nada a avisar. */
export function passkeyMessage(e: AuthFailure): string | null {
  if (e.name === 'NotAllowedError' || e.name === 'AbortError') return null
  if (e.name === 'InvalidStateError') return 'Este aparelho já tem uma chave cadastrada.'
  return 'Não foi possível usar a digital. Entre com a senha.'
}
