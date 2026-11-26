"use client"

import { useActionState } from "react"
import { LuLogOut } from "react-icons/lu"

import { logoutAction } from "@/app/actions/auth"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { initialAuthFormState } from "../types/auth-form-state"
import { InlineFeedback } from "./auth-form-ui"
import styles from "../styles/logout-form.module.css"
export function LogoutForm() {
  const [state, action, pending] = useActionState(
    logoutAction,
    initialAuthFormState
  )

  return (
    <form action={action} className={styles.form}>
      <InlineFeedback state={state} />
      <Button type="submit" variant="outline" size="lg" disabled={pending}>
        {pending ? <Spinner className="motion-reduce:animate-none" /> : null}
        {!pending ? <LuLogOut aria-hidden="true" /> : null}
        <span className={styles.longLabel}>
          {pending ? "Saindo…" : "Sair da conta"}
        </span>
        <span className={styles.shortLabel}>{pending ? "Saindo" : "Sair"}</span>
      </Button>
    </form>
  )
}
