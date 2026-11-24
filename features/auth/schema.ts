import { z } from "zod"

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email("Informe um e-mail válido.")
  .max(254, "O e-mail deve ter no máximo 254 caracteres.")

const passwordSchema = z
  .string()
  .min(8, "A senha precisa ter pelo menos 8 caracteres.")
  .max(72, "A senha deve ter no máximo 72 caracteres.")

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Informe sua senha.").max(72),
})

export const registrationSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Informe seu nome com pelo menos 2 caracteres.")
    .max(100, "O nome deve ter no máximo 100 caracteres."),
  email: emailSchema,
  password: passwordSchema,
})

export const emailOnlySchema = z.object({ email: emailSchema })

export const updatePasswordSchema = z
  .object({
    password: passwordSchema,
    passwordConfirmation: z.string().min(1, "Confirme sua nova senha.").max(72),
  })
  .superRefine(({ password, passwordConfirmation }, context) => {
    if (password !== passwordConfirmation) {
      context.addIssue({
        code: "custom",
        path: ["passwordConfirmation"],
        message: "As senhas não conferem.",
      })
    }
  })

export type LoginInput = z.infer<typeof loginSchema>
export type RegistrationInput = z.infer<typeof registrationSchema>
export type EmailOnlyInput = z.infer<typeof emailOnlySchema>
export type UpdatePasswordInput = z.infer<typeof updatePasswordSchema>
export type AuthField =
  | "name"
  | "email"
  | "password"
  | "passwordConfirmation"
