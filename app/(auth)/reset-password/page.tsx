import type { Metadata } from "next"
import { redirect } from "next/navigation"

import { AuthIntro, AuthShell } from "@/components/auth/auth-shell"
import { ResetPasswordForm } from "@/components/auth/auth-forms"
import { hasValidSession } from "@/features/auth/server"

export const metadata: Metadata = {
  title: "Redefinir senha | Ozma",
  description: "Escolha uma nova senha para sua conta Ozma.",
}

export default async function ResetPasswordPage() {
  if (!(await hasValidSession())) redirect("/login?notice=expired")

  return (
    <AuthShell>
      <AuthIntro
        eyebrow="QUASE LÁ"
        title="Escolha uma nova senha."
        description="Use uma senha segura que você ainda não utiliza em outro lugar."
      />
      <ResetPasswordForm />
    </AuthShell>
  )
}
