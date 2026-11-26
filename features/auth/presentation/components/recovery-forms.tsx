"use client"

import { useActionState, useState } from "react"
import Link from "next/link"
import { FaEnvelope } from "react-icons/fa6"

import {
  requestPasswordResetAction,
  updatePasswordAction,
} from "@/app/actions/auth"
import { RevealGroup, RevealItem } from "@/components/motion/reveal"
import { motionTokens } from "@/components/motion/tokens"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group"
import { initialAuthFormState } from "../types/auth-form-state"
import {
  AuthSuccess,
  FieldMessages,
  InlineFeedback,
  SubmitButton,
} from "./auth-form-ui"
import { PasswordInput } from "./password-input"
export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState(
    requestPasswordResetAction,
    initialAuthFormState
  )
  const [email, setEmail] = useState("")

  if (state.status === "email_sent") {
    return (
      <AuthSuccess
        eyebrow="VERIFIQUE SUA CAIXA DE ENTRADA"
        title="Se o e-mail estiver cadastrado, enviaremos um link"
        description="Confira sua caixa de entrada e a pasta de spam. O link de recuperação expira por segurança."
      >
        <Link href="/login" className="auth-text-link">
          Voltar para entrar
        </Link>
      </AuthSuccess>
    )
  }

  return (
    <form action={action} className="auth-form">
      <InlineFeedback state={state} />
      <RevealGroup maxSlots={1}>
        <RevealItem
          revealImmediately={
            state.status === "invalid" && Boolean(state.fieldErrors.email)
          }
        >
          <Field
            data-invalid={
              state.status === "invalid" && Boolean(state.fieldErrors.email)
            }
          >
            <FieldLabel htmlFor="recovery-email">E-mail</FieldLabel>
            <InputGroup className="auth-input-group">
              <InputGroupAddon
                className="auth-input-group__start"
                aria-hidden="true"
              >
                <FaEnvelope className="auth-input-group__icon" />
              </InputGroupAddon>
              <InputGroupInput
                id="recovery-email"
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="voce@exemplo.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
                aria-invalid={
                  state.status === "invalid" &&
                  Boolean(state.fieldErrors.email)
                }
                aria-describedby="recovery-email-error"
                className="auth-input"
              />
            </InputGroup>
            <FieldMessages
              id="recovery-email-error"
              messages={
                state.status === "invalid"
                  ? state.fieldErrors.email
                  : undefined
              }
            />
          </Field>
        </RevealItem>
      </RevealGroup>
      <RevealItem delayMs={motionTokens.staggerMs}>
        <SubmitButton pending={pending}>Enviar link</SubmitButton>
      </RevealItem>
    </form>
  )
}

export function ResetPasswordForm() {
  const [state, action, pending] = useActionState(
    updatePasswordAction,
    initialAuthFormState
  )

  if (state.status === "password_updated") {
    return (
      <AuthSuccess
        eyebrow="SENHA ATUALIZADA"
        title="Você já pode entrar novamente"
        description="Sua nova senha está pronta. Use-a na próxima vez que acessar sua conta."
      >
        <Link href="/login" className="auth-text-link">
          Ir para o login
        </Link>
      </AuthSuccess>
    )
  }

  return (
    <form action={action} className="auth-form">
      <InlineFeedback state={state} />

      <FieldGroup className="auth-fields">
        <RevealGroup maxSlots={2}>
          <RevealItem
            revealImmediately={
              state.status === "invalid" && Boolean(state.fieldErrors.password)
            }
          >
            <Field
              data-invalid={
                state.status === "invalid" &&
                Boolean(state.fieldErrors.password)
              }
            >
              <FieldLabel htmlFor="reset-password">Nova senha</FieldLabel>
              <PasswordInput
                id="reset-password"
                name="password"
                autoComplete="new-password"
                placeholder="Mínimo de 8 caracteres"
                required
                minLength={8}
                maxLength={72}
                aria-invalid={
                  state.status === "invalid" &&
                  Boolean(state.fieldErrors.password)
                }
                aria-describedby="reset-password-error"
                className="auth-input"
              />
              <FieldMessages
                id="reset-password-error"
                messages={
                  state.status === "invalid"
                    ? state.fieldErrors.password
                    : undefined
                }
              />
            </Field>
          </RevealItem>

          <RevealItem
            revealImmediately={
              state.status === "invalid" &&
              Boolean(state.fieldErrors.passwordConfirmation)
            }
          >
            <Field
              data-invalid={
                state.status === "invalid" &&
                Boolean(state.fieldErrors.passwordConfirmation)
              }
            >
              <FieldLabel htmlFor="reset-password-confirmation">
                Confirmar nova senha
              </FieldLabel>
              <PasswordInput
                id="reset-password-confirmation"
                name="passwordConfirmation"
                autoComplete="new-password"
                placeholder="Digite a senha mais uma vez"
                required
                minLength={8}
                maxLength={72}
                aria-invalid={
                  state.status === "invalid" &&
                  Boolean(state.fieldErrors.passwordConfirmation)
                }
                aria-describedby="reset-password-confirmation-error"
                className="auth-input"
              />
              <FieldMessages
                id="reset-password-confirmation-error"
                messages={
                  state.status === "invalid"
                    ? state.fieldErrors.passwordConfirmation
                    : undefined
                }
              />
            </Field>
          </RevealItem>
        </RevealGroup>
      </FieldGroup>

      <RevealItem delayMs={motionTokens.staggerMs * 2}>
        <SubmitButton pending={pending}>Salvar nova senha</SubmitButton>
      </RevealItem>
    </form>
  )
}
