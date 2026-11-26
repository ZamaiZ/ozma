import type {
  AuthenticatedUser,
  AuthOperation,
  EmailOnlyInput,
  LoginInput,
  PasskeyAuthenticationCredential,
  PasskeyChallenge,
  PasskeyRegistrationCredential,
  PasskeyResult,
  PasskeySummary,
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
  startPasskeyAuthentication(): Promise<PasskeyResult<PasskeyChallenge>>
  verifyPasskeyAuthentication(input: {
    challengeId: string
    credential: PasskeyAuthenticationCredential
  }): Promise<PasskeyResult<AuthenticatedUser>>
  startPasskeyRegistration(): Promise<PasskeyResult<PasskeyChallenge>>
  verifyPasskeyRegistration(input: {
    challengeId: string
    credential: PasskeyRegistrationCredential
  }): Promise<PasskeyResult<PasskeySummary>>
  listPasskeys(): Promise<PasskeyResult<PasskeySummary[]>>
  renamePasskey(input: {
    passkeyId: string
    friendlyName: string
  }): Promise<PasskeyResult<PasskeySummary>>
  removePasskey(input: { passkeyId: string }): Promise<PasskeyResult<null>>
}
