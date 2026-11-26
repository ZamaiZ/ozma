"use client"

import { useActionState, useState } from "react"
import Link from "next/link"
import { FaEnvelope, FaUser } from "react-icons/fa6"

import { registerAction, resendConfirmationAction } from "@/app/actions/auth"
import { RevealGroup, RevealItem } from "@/components/motion/reveal"
import { motionTokens } from "@/components/motion/tokens"
import { Button } from "@/components/ui/button"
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
export function RegisterForm() {
  const [state, action, pending] = useActionState(
    registerAction,
    initialAuthFormState
  )
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")

  if (state.status === "confirmation") {
    return (
      <AuthSuccess
        eyebrow="PRÓXIMO PASSO"
        title="Confira seu e-mail"
        description={`Se ${state.email} puder receber uma confirmação, você verá por lá como ativar sua conta.`}
      >
        <ResendConfirmationForm email={state.email} />
        <Link href="/login" className="auth-text-link">
          Voltar para entrar
        </Link>
      </AuthSuccess>
    )
  }

  return (
    <form action={action} className="auth-form">
      <InlineFeedback state={state} />

      <FieldGroup className="auth-fields">
        <RevealGroup maxSlots={3}>
          <RevealItem
            revealImmediately={
              state.status === "invalid" && Boolean(state.fieldErrors.name)
            }
          >
            <Field
              data-invalid={
                state.status === "invalid" && Boolean(state.fieldErrors.name)
              }
            >
              <FieldLabel htmlFor="register-name">Nome</FieldLabel>
              <InputGroup className="auth-input-group">
                <InputGroupAddon
                  className="auth-input-group__start"
                  aria-hidden="true"
                >
                  <FaUser className="auth-input-group__icon" />
                </InputGroupAddon>
                <InputGroupInput
                  id="register-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  placeholder="Como podemos chamar você?"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  required
                  maxLength={100}
                  aria-invalid={
                    state.status === "invalid" &&
                    Boolean(state.fieldErrors.name)
                  }
                  aria-describedby="register-name-error"
                  className="auth-input"
                />
              </InputGroup>
              <FieldMessages
                id="register-name-error"
                messages={
                  state.status === "invalid"
                    ? state.fieldErrors.name
                    : undefined
                }
              />
            </Field>
          </RevealItem>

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
              <FieldLabel htmlFor="register-email">E-mail</FieldLabel>
              <InputGroup className="auth-input-group">
                <InputGroupAddon
                  className="auth-input-group__start"
                  aria-hidden="true"
                >
                  <FaEnvelope className="auth-input-group__icon" />
                </InputGroupAddon>
                <InputGroupInput
                  id="register-email"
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
                  aria-describedby="register-email-error"
                  className="auth-input"
                />
              </InputGroup>
              <FieldMessages
                id="register-email-error"
                messages={
                  state.status === "invalid"
                    ? state.fieldErrors.email
                    : undefined
                }
              />
            </Field>
          </RevealItem>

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
              <FieldLabel htmlFor="register-password">Senha</FieldLabel>
              <PasswordInput
                id="register-password"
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
                aria-describedby="register-password-error"
                className="auth-input"
              />
              <FieldMessages
                id="register-password-error"
                messages={
                  state.status === "invalid"
                    ? state.fieldErrors.password
                    : undefined
                }
              />
            </Field>
          </RevealItem>
        </RevealGroup>
      </FieldGroup>

      <RevealItem
        className="auth-form__hint-reveal"
        delayMs={motionTokens.staggerMs * 3}
      >
        <p className="auth-form__hint">
          Use uma senha com pelo menos 8 caracteres. Você pode colar uma senha
          segura.
        </p>
      </RevealItem>
      <RevealItem delayMs={motionTokens.staggerMs * 4}>
        <SubmitButton pending={pending}>Criar conta</SubmitButton>
      </RevealItem>
    </form>
  )
}

function ResendConfirmationForm({ email }: { email: string }) {
  const [state, action, pending] = useActionState(
    resendConfirmationAction,
    initialAuthFormState
  )

  return (
    <form action={action} className="auth-resend-form">
      <input type="hidden" name="email" value={email} />
      <InlineFeedback state={state} />
      {state.status === "confirmation" && (
        <p className="auth-form__success-note" role="status">
          Se a conta puder receber confirmação, um novo link chegará em breve.
        </p>
      )}
      <Button
        type="submit"
        variant="outline"
        size="lg"
        className="auth-submit auth-submit--outline"
        disabled={pending}
      >
        {pending ? "Enviando…" : "Reenviar link"}
      </Button>
    </form>
  )
}
