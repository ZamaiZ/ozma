"use client"

import { useEffect, useState } from "react"
import { FaFingerprint } from "react-icons/fa6"

import {
  startPasskeyAuthenticationAction,
  verifyPasskeyAuthenticationAction,
} from "@/app/actions/auth"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import {
  getPasskeyBrowserMessage,
  getPasskeyErrorMessage,
  getPasskeyInteractionError,
} from "../auth-feedback"
import type {
  PasskeyAuthenticationCredential,
  PasskeyBrowserStatus,
} from "../../application/contracts"
import {
  getPasskeyBrowserStatus,
  getPasskeyAssertion,
} from "../../infrastructure/webauthn/passkey-browser"
import styles from "../styles/passkey.module.css"

export function PasskeyLoginButton({
  allowedOrigins,
}: {
  allowedOrigins: string[]
}) {
  const [browserStatus, setBrowserStatus] =
    useState<PasskeyBrowserStatus>("checking")
  const [pending, setPending] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)

  useEffect(() => {
    setBrowserStatus(getPasskeyBrowserStatus(allowedOrigins))
  }, [allowedOrigins])

  if (browserStatus === "checking") return null

  if (browserStatus !== "available") {
    return (
      <div className={styles.passkeyLogin}>
        <p className={styles.passkeyAvailability} role="status">
          {getPasskeyBrowserMessage(browserStatus)}
        </p>
        <div className={styles.authDivider}>ou entre com e-mail</div>
      </div>
    )
  }

  async function handleSignIn() {
    if (pending) return
    setPending(true)
    setFeedback(null)

    let challenge: Awaited<ReturnType<typeof startPasskeyAuthenticationAction>>
    try {
      challenge = await startPasskeyAuthenticationAction()
    } catch {
      setFeedback(
        "Não foi possível iniciar o acesso por chave. Tente novamente."
      )
      setPending(false)
      return
    }

    if (!challenge.ok) {
      setFeedback(getPasskeyErrorMessage(challenge.code))
      setPending(false)
      return
    }

    let credential: PasskeyAuthenticationCredential
    try {
      credential = await getPasskeyAssertion(challenge.data.options)
    } catch (error) {
      setFeedback(getPasskeyInteractionError(error, "login"))
      setPending(false)
      return
    }

    let result: Awaited<ReturnType<typeof verifyPasskeyAuthenticationAction>>
    try {
      result = await verifyPasskeyAuthenticationAction({
        challengeId: challenge.data.challengeId,
        credential,
      })
    } catch {
      setFeedback(
        "A confirmação não foi concluída. Tente novamente ou use sua senha."
      )
      setPending(false)
      return
    }
    if (!result.ok) {
      setFeedback(getPasskeyErrorMessage(result.code))
      setPending(false)
    }
  }

  return (
    <div className={styles.passkeyLogin}>
      <Button
        type="button"
        variant="outline"
        size="lg"
        className={styles.passkeyLoginButton}
        onClick={handleSignIn}
        disabled={pending}
        aria-busy={pending}
      >
        {pending ? (
          <Spinner aria-hidden="true" className="motion-reduce:animate-none" />
        ) : (
          <FaFingerprint aria-hidden="true" />
        )}
        <span>
          {pending
            ? "Aguardando confirmação…"
            : "Entrar com biometria ou chave"}
        </span>
      </Button>
      <p className={styles.passkeyHint}>
        Face ID, impressão digital, PIN ou outra chave disponível no
        dispositivo.
      </p>
      {feedback && (
        <p className={styles.passkeyFeedback} role="status" aria-live="polite">
          {feedback}
        </p>
      )}
      <div className={styles.authDivider} aria-hidden="true">
        ou entre com e-mail
      </div>
    </div>
  )
}
