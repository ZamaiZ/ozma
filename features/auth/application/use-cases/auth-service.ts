import type { AuthProvider } from "../ports/auth-provider"

export function createAuthService(provider: AuthProvider) {
  return {
    hasValidSession: () => provider.hasValidSession(),
    getAuthenticatedUser: () => provider.getAuthenticatedUser(),
    signIn: (input: Parameters<AuthProvider["signIn"]>[0]) =>
      provider.signIn(input),
    register: (input: Parameters<AuthProvider["register"]>[0]) =>
      provider.register(input),
    resendConfirmation: (
      input: Parameters<AuthProvider["resendConfirmation"]>[0]
    ) => provider.resendConfirmation(input),
    requestPasswordReset: (
      input: Parameters<AuthProvider["requestPasswordReset"]>[0]
    ) => provider.requestPasswordReset(input),
    updatePassword: (input: Parameters<AuthProvider["updatePassword"]>[0]) =>
      provider.updatePassword(input),
    signOut: () => provider.signOut(),
    startPasskeyAuthentication: () => provider.startPasskeyAuthentication(),
    verifyPasskeyAuthentication: (
      input: Parameters<AuthProvider["verifyPasskeyAuthentication"]>[0]
    ) => provider.verifyPasskeyAuthentication(input),
    startPasskeyRegistration: () => provider.startPasskeyRegistration(),
    verifyPasskeyRegistration: (
      input: Parameters<AuthProvider["verifyPasskeyRegistration"]>[0]
    ) => provider.verifyPasskeyRegistration(input),
    listPasskeys: () => provider.listPasskeys(),
    renamePasskey: (input: Parameters<AuthProvider["renamePasskey"]>[0]) =>
      provider.renamePasskey(input),
    removePasskey: (input: Parameters<AuthProvider["removePasskey"]>[0]) =>
      provider.removePasskey(input),
  }
}
