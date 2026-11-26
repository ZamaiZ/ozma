import type {
  AuthenticatedUser,
  AuthOperation,
  EmailOnlyInput,
  LoginInput,
  RegistrationInput,
  UpdatePasswordInput,
} from "../contracts"

export interface AuthProvider {
  hasValidSession(): Promise<boolean>
  getAuthenticatedUser(): Promise<AuthenticatedUser | null>
  signIn(input: LoginInput): Promise<AuthOperation>
  register(
    input: RegistrationInput
  ): Promise<AuthOperation & { hasSession?: boolean }>
  resendConfirmation(input: EmailOnlyInput): Promise<AuthOperation>
  requestPasswordReset(input: EmailOnlyInput): Promise<AuthOperation>
  updatePassword(input: UpdatePasswordInput): Promise<AuthOperation>
  signOut(): Promise<AuthOperation>
}
