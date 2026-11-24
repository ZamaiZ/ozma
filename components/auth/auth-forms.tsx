"use client"

import { useActionState, useState } from "react"
import Link from "next/link"
import {
  LuArrowRight,
  LuCheck,
  LuCircleAlert,
  LuLogOut,
  LuMail,
  LuUserRound,
} from "react-icons/lu"

import {
  loginAction,
  logoutAction,
  registerAction,
  requestPasswordResetAction,
  resendConfirmationAction,
  updatePasswordAction,
} from "@/app/actions/auth"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { getAuthFeedback, initialAuthFormState, type AuthFormState } from "@/features/auth/state"
import { PasswordInput } from "./password-input"

function InlineFeedback({ state }: { state: AuthFormState }) {
  if (state.status !== "feedback") return null
  const feedback = getAuthFeedback(state.code)

  return (
    <Alert variant={feedback.variant} className="auth-feedback">
      <LuCircleAlert aria-hidden="true" />
      <AlertTitle>{feedback.title}</AlertTitle>
      <AlertDescription>{feedback.description}</AlertDescription>
    </Alert>
  )
}

function FieldMessages({ id, messages }: { id: string; messages?: string[] }) {
  return <FieldError id={id} errors={messages?.map((message) => ({ message }))} />
}

function SubmitButton({ children, pending }: { children: string; pending: boolean }) {
  return (
    <Button type="submit" size="lg" className="auth-submit" disabled={pending}>
      <span>{pending ? "Aguarde" : children}</span>
      {pending ? (
        <Spinner aria-label="Processando" className="motion-reduce:animate-none" />
      ) : (
        <LuArrowRight aria-hidden="true" />
      )}
    </Button>
  )
}

function AuthSuccess({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string
  title: string
  description: string
  children?: React.ReactNode
}) {
  return (
    <div className="auth-success" role="status">
      <div className="auth-success__icon">
        <LuCheck aria-hidden="true" />
      </div>
      <p className="auth-eyebrow">{eyebrow}</p>
      <h2>{title}</h2>
      <p className="auth-copy">{description}</p>
      {children}
    </div>
  )
}

export function LoginForm({ notice }: { notice?: "expired" }) {
  const [state, action, pending] = useActionState(loginAction, initialAuthFormState)
  const [email, setEmail] = useState("")

  return (
    <form action={action} className="auth-form">
      {notice === "expired" && (
        <Alert variant="warning" className="auth-feedback">
          <LuCircleAlert aria-hidden="true" />
          <AlertTitle>Link expirado</AlertTitle>
          <AlertDescription>Solicite um novo link para continuar.</AlertDescription>
        </Alert>
      )}
      <InlineFeedback state={state} />

      <FieldGroup className="auth-fields">
        <Field data-invalid={state.status === "invalid" && Boolean(state.fieldErrors.email)}>
          <FieldLabel htmlFor="login-email">E-mail</FieldLabel>
          <div className="auth-input-wrap">
            <LuMail aria-hidden="true" className="auth-input-wrap__icon" />
            <Input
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
              aria-invalid={state.status === "invalid" && Boolean(state.fieldErrors.email)}
              aria-describedby="login-email-error"
              className="auth-input"
            />
          </div>
          <FieldMessages
            id="login-email-error"
            messages={state.status === "invalid" ? state.fieldErrors.email : undefined}
          />
        </Field>

        <Field data-invalid={state.status === "invalid" && Boolean(state.fieldErrors.password)}>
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
            aria-invalid={state.status === "invalid" && Boolean(state.fieldErrors.password)}
            aria-describedby="login-password-error"
            className="auth-input auth-input--password"
          />
          <FieldMessages
            id="login-password-error"
            messages={state.status === "invalid" ? state.fieldErrors.password : undefined}
          />
        </Field>
      </FieldGroup>

      <SubmitButton pending={pending}>Entrar</SubmitButton>
    </form>
  )
}

export function RegisterForm() {
  const [state, action, pending] = useActionState(registerAction, initialAuthFormState)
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
        <Field data-invalid={state.status === "invalid" && Boolean(state.fieldErrors.name)}>
          <FieldLabel htmlFor="register-name">Nome</FieldLabel>
          <div className="auth-input-wrap">
            <LuUserRound aria-hidden="true" className="auth-input-wrap__icon" />
            <Input
              id="register-name"
              name="name"
              type="text"
              autoComplete="name"
              placeholder="Como podemos chamar você?"
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
              maxLength={100}
              aria-invalid={state.status === "invalid" && Boolean(state.fieldErrors.name)}
              aria-describedby="register-name-error"
              className="auth-input"
            />
          </div>
          <FieldMessages
            id="register-name-error"
            messages={state.status === "invalid" ? state.fieldErrors.name : undefined}
          />
        </Field>

        <Field data-invalid={state.status === "invalid" && Boolean(state.fieldErrors.email)}>
          <FieldLabel htmlFor="register-email">E-mail</FieldLabel>
          <div className="auth-input-wrap">
            <LuMail aria-hidden="true" className="auth-input-wrap__icon" />
            <Input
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
              aria-invalid={state.status === "invalid" && Boolean(state.fieldErrors.email)}
              aria-describedby="register-email-error"
              className="auth-input"
            />
          </div>
          <FieldMessages
            id="register-email-error"
            messages={state.status === "invalid" ? state.fieldErrors.email : undefined}
          />
        </Field>

        <Field data-invalid={state.status === "invalid" && Boolean(state.fieldErrors.password)}>
          <FieldLabel htmlFor="register-password">Senha</FieldLabel>
          <PasswordInput
            id="register-password"
            name="password"
            autoComplete="new-password"
            placeholder="Mínimo de 8 caracteres"
            required
            minLength={8}
            maxLength={72}
            aria-invalid={state.status === "invalid" && Boolean(state.fieldErrors.password)}
            aria-describedby="register-password-error"
            className="auth-input auth-input--password"
          />
          <FieldMessages
            id="register-password-error"
            messages={state.status === "invalid" ? state.fieldErrors.password : undefined}
          />
        </Field>
      </FieldGroup>

      <p className="auth-form__hint">
        Use uma senha com pelo menos 8 caracteres. Você pode colar uma senha segura.
      </p>
      <SubmitButton pending={pending}>Criar conta</SubmitButton>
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
      <Button type="submit" variant="outline" size="lg" className="auth-submit auth-submit--outline" disabled={pending}>
        {pending ? "Enviando…" : "Reenviar link"}
      </Button>
    </form>
  )
}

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
      <Field data-invalid={state.status === "invalid" && Boolean(state.fieldErrors.email)}>
        <FieldLabel htmlFor="recovery-email">E-mail</FieldLabel>
        <div className="auth-input-wrap">
          <LuMail aria-hidden="true" className="auth-input-wrap__icon" />
          <Input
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
            aria-invalid={state.status === "invalid" && Boolean(state.fieldErrors.email)}
            aria-describedby="recovery-email-error"
            className="auth-input"
          />
        </div>
        <FieldMessages
          id="recovery-email-error"
          messages={state.status === "invalid" ? state.fieldErrors.email : undefined}
        />
      </Field>
      <SubmitButton pending={pending}>Enviar link</SubmitButton>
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
        <Field data-invalid={state.status === "invalid" && Boolean(state.fieldErrors.password)}>
          <FieldLabel htmlFor="reset-password">Nova senha</FieldLabel>
          <PasswordInput
            id="reset-password"
            name="password"
            autoComplete="new-password"
            placeholder="Mínimo de 8 caracteres"
            required
            minLength={8}
            maxLength={72}
            aria-invalid={state.status === "invalid" && Boolean(state.fieldErrors.password)}
            aria-describedby="reset-password-error"
            className="auth-input auth-input--password"
          />
          <FieldMessages
            id="reset-password-error"
            messages={state.status === "invalid" ? state.fieldErrors.password : undefined}
          />
        </Field>

        <Field data-invalid={state.status === "invalid" && Boolean(state.fieldErrors.passwordConfirmation)}>
          <FieldLabel htmlFor="reset-password-confirmation">Confirmar nova senha</FieldLabel>
          <PasswordInput
            id="reset-password-confirmation"
            name="passwordConfirmation"
            autoComplete="new-password"
            placeholder="Digite a senha mais uma vez"
            required
            minLength={8}
            maxLength={72}
            aria-invalid={state.status === "invalid" && Boolean(state.fieldErrors.passwordConfirmation)}
            aria-describedby="reset-password-confirmation-error"
            className="auth-input auth-input--password"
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
      </FieldGroup>

      <SubmitButton pending={pending}>Salvar nova senha</SubmitButton>
    </form>
  )
}

export function LogoutForm() {
  const [state, action, pending] = useActionState(logoutAction, initialAuthFormState)

  return (
    <form action={action} className="home-logout-form">
      <InlineFeedback state={state} />
      <Button type="submit" variant="outline" size="lg" disabled={pending}>
        {pending ? <Spinner className="motion-reduce:animate-none" /> : null}
        {!pending ? <LuLogOut aria-hidden="true" /> : null}
        <span className="home-logout-form__long-label">{pending ? "Saindo…" : "Sair da conta"}</span>
        <span className="home-logout-form__short-label">{pending ? "Saindo" : "Sair"}</span>
      </Button>
    </form>
  )
}
