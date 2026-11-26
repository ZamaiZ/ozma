import type { Metadata } from "next"
import { redirect } from "next/navigation"

import {
  AuthIntro,
  AuthShell,
} from "@/features/auth/presentation/components/auth-shell"
import { ResetPasswordForm } from "@/features/auth/presentation/components/auth-forms"
import { getAuthService } from "@/app/_composition/auth"

export const metadata: Metadata = {
  title: "Redefinir senha | Ozma",
  description: "Escolha uma nova senha para sua conta Ozma.",
}

export default async function ResetPasswordPage() {
  const auth = await getAuthService()
  if (!(await auth.hasValidSession())) redirect("/login?notice=expired")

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
