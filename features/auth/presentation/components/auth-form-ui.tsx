"use client"

import { LuArrowRight, LuCheck, LuCircleAlert } from "react-icons/lu"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { FieldError } from "@/components/ui/field"
import { Spinner } from "@/components/ui/spinner"
import type { AuthFormState } from "../types/auth-form-state"
import { getAuthFeedback } from "../auth-feedback"

export function InlineFeedback({ state }: { state: AuthFormState }) {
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

export function FieldMessages({
  id,
  messages,
}: {
  id: string
  messages?: string[]
}) {
  return (
    <FieldError id={id} errors={messages?.map((message) => ({ message }))} />
  )
}

export function SubmitButton({
  children,
  pending,
}: {
  children: string
  pending: boolean
}) {
  return (
    <Button type="submit" size="lg" className="auth-submit" disabled={pending}>
      <span>{pending ? "Aguarde" : children}</span>
      {pending ? (
        <Spinner
          aria-label="Processando"
          className="motion-reduce:animate-none"
        />
      ) : (
        <LuArrowRight aria-hidden="true" />
      )}
    </Button>
  )
}

export function AuthSuccess({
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
