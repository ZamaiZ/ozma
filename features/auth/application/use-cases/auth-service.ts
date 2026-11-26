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
  }
}
