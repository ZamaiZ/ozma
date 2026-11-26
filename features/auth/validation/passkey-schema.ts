import { z } from "zod"

const base64UrlSchema = z
  .string()
  .min(1)
  .max(262_144)
  .regex(/^[A-Za-z0-9_-]+$/)

function isSerializable(value: unknown, depth = 0): boolean {
  if (depth > 8) return false
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "boolean" ||
    (typeof value === "number" && Number.isFinite(value))
  ) {
    return true
  }
  if (Array.isArray(value)) {
    return (
      value.length <= 256 &&
      value.every((item) => isSerializable(item, depth + 1))
    )
  }
  if (!value || typeof value !== "object") return false

  const entries = Object.entries(value)
  return (
    entries.length <= 64 &&
    entries.every(([, item]) => isSerializable(item, depth + 1))
  )
}

const extensionResultsSchema = z.custom<AuthenticationExtensionsClientOutputs>(
  (value): value is AuthenticationExtensionsClientOutputs =>
    Boolean(value) &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    isSerializable(value)
)

const credentialBaseSchema = z.object({
  id: base64UrlSchema,
  rawId: base64UrlSchema,
  type: z.literal("public-key"),
  authenticatorAttachment: z.enum(["platform", "cross-platform"]).optional(),
  clientExtensionResults: extensionResultsSchema,
})

const passkeyTransportsSchema = z.array(
  z.enum(["ble", "hybrid", "internal", "nfc", "usb"])
)

export const passkeyRegistrationCredentialSchema = credentialBaseSchema.extend({
  response: z.object({
    attestationObject: base64UrlSchema,
    clientDataJSON: base64UrlSchema,
    transports: passkeyTransportsSchema.optional(),
    authenticatorData: base64UrlSchema.optional(),
    publicKey: base64UrlSchema.optional(),
    publicKeyAlgorithm: z.number().int().optional(),
  }),
})

export const passkeyAuthenticationCredentialSchema =
  credentialBaseSchema.extend({
    response: z.object({
      authenticatorData: base64UrlSchema,
      clientDataJSON: base64UrlSchema,
      signature: base64UrlSchema,
      userHandle: base64UrlSchema.nullable().optional(),
    }),
  })

export const passkeyRegistrationInputSchema = z.object({
  challengeId: z.string().min(1).max(128),
  credential: passkeyRegistrationCredentialSchema,
})

export const passkeyAuthenticationInputSchema = z.object({
  challengeId: z.string().min(1).max(128),
  credential: passkeyAuthenticationCredentialSchema,
})

export const passkeyIdSchema = z.string().uuid()

export const passkeyRenameSchema = z.object({
  passkeyId: passkeyIdSchema,
  friendlyName: z.string().trim().min(1).max(120),
})
