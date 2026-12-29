import { expect, it } from 'vitest'
import { resolveAccess } from '../../src/features/auth/domain/access'
import { authMessage, passkeyMessage } from '../../src/features/auth/domain/messages'
import { normalizeEmail, passwordProblem } from '../../src/features/auth/domain/password'

it('mensagens', () => {
  expect(authMessage({ code: 'invalid_credentials', message: '' })).toBe('E-mail ou senha incorretos.')
  expect(authMessage({ status: 429, message: '' })).toBe('Muitas tentativas. Aguarde um instante e tente de novo.')
  expect(authMessage({ message: 'Database error saving new user' })).toBe('Este e-mail não tem permissão para criar a conta.')
  expect(authMessage({ code: 'user_already_exists', message: '' })).toBe('Já existe uma conta com este e-mail.')
  expect(authMessage({ name: 'AuthRetryableFetchError', message: 'Failed to fetch' })).toBe('Sem conexão. Verifique a internet e tente de novo.')
  // o cliente trata o 500 do gatilho como falha de rede: a mensagem do banco vem primeiro
  expect(authMessage({ name: 'AuthRetryableFetchError', status: 500, message: 'Database error saving new user' })).toBe('Este e-mail não tem permissão para criar a conta.')
})

it('digital: cancelar não vira erro', () => {
  expect(passkeyMessage({ name: 'NotAllowedError', message: '' })).toBeNull()
  expect(passkeyMessage({ name: 'AbortError', message: '' })).toBeNull()
  expect(passkeyMessage({ name: 'InvalidStateError', message: '' })).toBe('Este aparelho já tem uma chave cadastrada.')
  expect(passkeyMessage({ message: 'boom' })).toBe('Não foi possível usar a digital. Entre com a senha.')
})

it('falha de rede não desloga nem tira quem já entrou', () => {
  const at = (hasSession: boolean, member: boolean | null, failed: boolean, previous: 'loading' | 'member') =>
    resolveAccess({ hasSession, member, failed, previous })
  expect(at(false, null, false, 'loading')).toBe('anon')
  expect(at(true, true, false, 'loading')).toBe('member')
  expect(at(true, false, false, 'member')).toBe('denied')
  expect(at(true, null, true, 'loading')).toBe('offline')
  expect(at(true, null, true, 'member')).toBe('member')
})

it('senha e e-mail', () => {
  expect(passwordProblem('1234567', '1234567')).toBe('Use pelo menos 8 caracteres.')
  expect(passwordProblem('12345678', '12345679')).toBe('As senhas não são iguais.')
  expect(passwordProblem('12345678', '12345678', '12345678')).toBe('A nova senha precisa ser diferente da atual.')
  expect(passwordProblem('12345678', '12345678')).toBeNull()
  expect(normalizeEmail('  Eu@Exemplo.COM ')).toBe('eu@exemplo.com')
})
