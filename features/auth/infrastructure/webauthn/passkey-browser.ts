import type {
  PasskeyBrowserStatus,
  PasskeyAuthenticationCredential,
  PasskeyRegistrationCredential,
} from "../../application/contracts"

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value)
}

function isCredentialDescriptorJson(
  value: unknown
): value is PublicKeyCredentialDescriptorJSON {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    value.type === "public-key" &&
    (value.transports === undefined ||
      (Array.isArray(value.transports) &&
        value.transports.every((transport) => typeof transport === "string")))
  )
}

function isCreationOptionsJson(
  value: unknown
): value is PublicKeyCredentialCreationOptionsJSON {
  return (
    isRecord(value) &&
    typeof value.challenge === "string" &&
    isRecord(value.rp) &&
    typeof value.rp.name === "string" &&
    isRecord(value.user) &&
    typeof value.user.id === "string" &&
    typeof value.user.name === "string" &&
    typeof value.user.displayName === "string" &&
    Array.isArray(value.pubKeyCredParams) &&
    value.pubKeyCredParams.every(
      (parameter) =>
        isRecord(parameter) &&
        parameter.type === "public-key" &&
        typeof parameter.alg === "number"
    ) &&
    (value.excludeCredentials === undefined ||
      (Array.isArray(value.excludeCredentials) &&
        value.excludeCredentials.every(isCredentialDescriptorJson)))
  )
}

function isRequestOptionsJson(
  value: unknown
): value is PublicKeyCredentialRequestOptionsJSON {
  return (
    isRecord(value) &&
    typeof value.challenge === "string" &&
    (value.allowCredentials === undefined ||
      (Array.isArray(value.allowCredentials) &&
        value.allowCredentials.every(isCredentialDescriptorJson)))
  )
}

function decodeBase64Url(value: string): ArrayBuffer {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/")
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=")
  const binary = window.atob(padded)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index)
  }
  return bytes.buffer
}

function encodeBase64Url(value: ArrayBuffer): string {
  const bytes = new Uint8Array(value)
  let binary = ""
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return window
    .btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "")
}

function toCredentialDescriptor(
  credential: PublicKeyCredentialDescriptorJSON
): PublicKeyCredentialDescriptor {
  return {
    id: decodeBase64Url(credential.id),
    type: "public-key",
  }
}

function toAttestationPreference(
  value: string
): AttestationConveyancePreference {
  switch (value) {
    case "direct":
    case "enterprise":
    case "indirect":
    case "none":
      return value
    default:
      throw new Error("Invalid passkey attestation preference")
  }
}

function toUserVerificationRequirement(
  value: string
): UserVerificationRequirement {
  switch (value) {
    case "discouraged":
    case "preferred":
    case "required":
      return value
    default:
      throw new Error("Invalid passkey user verification requirement")
  }
}

function toPrfValues(
  value: AuthenticationExtensionsPRFValuesJSON
): AuthenticationExtensionsPRFValues {
  return {
    first: decodeBase64Url(value.first),
    ...(value.second === undefined
      ? {}
      : { second: decodeBase64Url(value.second) }),
  }
}

function toAuthenticationExtensions(
  value?: AuthenticationExtensionsClientInputsJSON
): AuthenticationExtensionsClientInputs | undefined {
  if (!value) return undefined

  const extensions: AuthenticationExtensionsClientInputs = {}
  if (value.appid !== undefined) extensions.appid = value.appid
  if (value.credProps !== undefined) extensions.credProps = value.credProps

  if (value.largeBlob) {
    const { write, ...largeBlobOptions } = value.largeBlob
    extensions.largeBlob = {
      ...largeBlobOptions,
      ...(write === undefined ? {} : { write: decodeBase64Url(write) }),
    }
  }

  if (value.prf) {
    extensions.prf = {
      ...(value.prf.eval === undefined
        ? {}
        : { eval: toPrfValues(value.prf.eval) }),
      ...(value.prf.evalByCredential === undefined
        ? {}
        : {
            evalByCredential: Object.fromEntries(
              Object.entries(value.prf.evalByCredential).map(
                ([credentialId, prfValues]) => [
                  credentialId,
                  toPrfValues(prfValues),
                ]
              )
            ),
          }),
    }
  }

  return extensions
}

function toCreationOptions(value: unknown): PublicKeyCredentialCreationOptions {
  if (!isCreationOptionsJson(value)) {
    throw new Error("Invalid passkey registration options")
  }

  if (typeof PublicKeyCredential.parseCreationOptionsFromJSON === "function") {
    return PublicKeyCredential.parseCreationOptionsFromJSON(value)
  }

  const {
    challenge,
    user,
    excludeCredentials,
    attestation,
    extensions,
    hints: _hints,
    ...options
  } = value

  return {
    ...options,
    challenge: decodeBase64Url(challenge),
    user: { ...user, id: decodeBase64Url(user.id) },
    excludeCredentials: excludeCredentials?.map(toCredentialDescriptor),
    ...(attestation === undefined
      ? {}
      : { attestation: toAttestationPreference(attestation) }),
    ...(extensions === undefined
      ? {}
      : { extensions: toAuthenticationExtensions(extensions) }),
  }
}

function toRequestOptions(value: unknown): PublicKeyCredentialRequestOptions {
  if (!isRequestOptionsJson(value)) {
    throw new Error("Invalid passkey authentication options")
  }

  if (typeof PublicKeyCredential.parseRequestOptionsFromJSON === "function") {
    return PublicKeyCredential.parseRequestOptionsFromJSON(value)
  }

  const {
    challenge,
    allowCredentials,
    userVerification,
    extensions,
    hints: _hints,
    ...options
  } = value

  return {
    ...options,
    challenge: decodeBase64Url(challenge),
    allowCredentials: allowCredentials?.map(toCredentialDescriptor),
    ...(userVerification === undefined
      ? {}
      : { userVerification: toUserVerificationRequirement(userVerification) }),
    ...(extensions === undefined
      ? {}
      : { extensions: toAuthenticationExtensions(extensions) }),
  }
}

function attachmentOf(credential: PublicKeyCredential) {
  return credential.authenticatorAttachment === "platform" ||
    credential.authenticatorAttachment === "cross-platform"
    ? credential.authenticatorAttachment
    : undefined
}

function requirePublicKeyCredential(
  credential: Credential | null
): PublicKeyCredential {
  if (!(credential instanceof PublicKeyCredential)) {
    throw new Error("The authenticator returned no public-key credential")
  }
  return credential
}

export function getPasskeyBrowserStatus(
  allowedOrigins: readonly string[]
): PasskeyBrowserStatus {
  if (typeof window === "undefined") return "unsupported_browser"
  if (!window.isSecureContext) return "insecure_context"
  if (!allowedOrigins.includes(window.location.origin)) {
    return "origin_not_allowed"
  }
  if (
    typeof PublicKeyCredential === "undefined" ||
    typeof navigator.credentials?.create !== "function" ||
    typeof navigator.credentials?.get !== "function"
  ) {
    return "unsupported_browser"
  }
  return "available"
}

export async function createPasskey(
  options: unknown
): Promise<PasskeyRegistrationCredential> {
  const credential = requirePublicKeyCredential(
    await navigator.credentials.create({
      publicKey: toCreationOptions(options),
    })
  )
  if (!(credential.response instanceof AuthenticatorAttestationResponse)) {
    throw new Error(
      "The authenticator returned an invalid registration response"
    )
  }

  return {
    id: credential.id,
    rawId: encodeBase64Url(credential.rawId),
    type: "public-key",
    authenticatorAttachment: attachmentOf(credential),
    clientExtensionResults: credential.getClientExtensionResults(),
    response: {
      attestationObject: encodeBase64Url(credential.response.attestationObject),
      clientDataJSON: encodeBase64Url(credential.response.clientDataJSON),
    },
  }
}

export async function getPasskeyAssertion(
  options: unknown
): Promise<PasskeyAuthenticationCredential> {
  const credential = requirePublicKeyCredential(
    await navigator.credentials.get({ publicKey: toRequestOptions(options) })
  )
  if (!(credential.response instanceof AuthenticatorAssertionResponse)) {
    throw new Error("The authenticator returned an invalid sign-in response")
  }

  const userHandle = credential.response.userHandle

  return {
    id: credential.id,
    rawId: encodeBase64Url(credential.rawId),
    type: "public-key",
    authenticatorAttachment: attachmentOf(credential),
    clientExtensionResults: credential.getClientExtensionResults(),
    response: {
      authenticatorData: encodeBase64Url(credential.response.authenticatorData),
      clientDataJSON: encodeBase64Url(credential.response.clientDataJSON),
      signature: encodeBase64Url(credential.response.signature),
      userHandle: userHandle ? encodeBase64Url(userHandle) : null,
    },
  }
}
