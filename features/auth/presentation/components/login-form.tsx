"use client"

import { useActionState, useState } from "react"
import Link from "next/link"
import { FaEnvelope } from "react-icons/fa6"
import { LuCircleAlert } from "react-icons/lu"

import { loginAction } from "@/app/actions/auth"
import { RevealGroup, RevealItem } from "@/components/motion/reveal"
import { motionTokens } from "@/components/motion/tokens"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group"
import { initialAuthFormState } from "../types/auth-form-state"
import { FieldMessages, InlineFeedback, SubmitButton } from "./auth-form-ui"
import { PasswordInput } from "./password-input"
import { PasskeyLoginButton } from "./passkey-login-button"
export function LoginForm({
  notice,
  passkeyOrigins,
}: {
  notice?: "expired"
  passkeyOrigins: string[]
}) {
  const [state, action, pending] = useActionState(
    loginAction,
    initialAuthFormState
  )
  const [email, setEmail] = useState("")

  return (
    <form action={action} className="auth-form">
      {notice === "expired" && (
        <Alert variant="warning" className="auth-feedback">
          <LuCircleAlert aria-hidden="true" />
          <AlertTitle>Link expirado</AlertTitle>
          <AlertDescription>
            Solicite um novo link para continuar.
          </AlertDescription>
        </Alert>
      )}
      <InlineFeedback state={state} />

      <RevealGroup maxSlots={4}>
        <RevealItem>
          <PasskeyLoginButton allowedOrigins={passkeyOrigins} />
        </RevealItem>
        <RevealItem>
          <FieldGroup className="auth-fields">
            <RevealGroup maxSlots={2}>
              <RevealItem
                revealImmediately={
                  state.status === "invalid" && Boolean(state.fieldErrors.email)
                }
              >
                <Field
                  data-invalid={
                    state.status === "invalid" &&
                    Boolean(state.fieldErrors.email)
                  }
                >
                  <FieldLabel htmlFor="login-email">E-mail</FieldLabel>
                  <InputGroup className="auth-input-group">
                    <InputGroupAddon
                      className="auth-input-group__start"
                      aria-hidden="true"
                    >
                      <FaEnvelope className="auth-input-group__icon" />
                    </InputGroupAddon>
                    <InputGroupInput
                      id="login-email"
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
                      aria-describedby="login-email-error"
                      className="auth-input"
                    />
                  </InputGroup>
                  <FieldMessages
                    id="login-email-error"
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
                  state.status === "invalid" &&
                  Boolean(state.fieldErrors.password)
                }
              >
                <Field
                  data-invalid={
                    state.status === "invalid" &&
                    Boolean(state.fieldErrors.password)
                  }
                >
                  <div className="auth-label-row">
                    <FieldLabel htmlFor="login-password">Senha</FieldLabel>
                    <Link href="/forgot-password" className="auth-inline-link">
                      Esqueceu a senha?
                    </Link>
                  </div>
                  <PasswordInput
                    id="login-password"
                    name="password"
                    autoComplete="current-password"
                    placeholder="Sua senha"
                    required
                    aria-invalid={
                      state.status === "invalid" &&
                      Boolean(state.fieldErrors.password)
                    }
                    aria-describedby="login-password-error"
                    className="auth-input"
                  />
                  <FieldMessages
                    id="login-password-error"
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
        </RevealItem>
        <RevealItem delayMs={motionTokens.staggerMs * 3}>
          <SubmitButton pending={pending}>Entrar</SubmitButton>
        </RevealItem>
      </RevealGroup>
    </form>
  )
}
