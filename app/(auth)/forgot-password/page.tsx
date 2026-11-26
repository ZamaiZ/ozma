import type { Metadata } from "next"
import Link from "next/link"

import {
  AuthIntro,
  AuthShell,
} from "@/features/auth/presentation/components/auth-shell"
import { ForgotPasswordForm } from "@/features/auth/presentation/components/auth-forms"

export const metadata: Metadata = {
  title: "Recuperar senha | Ozma",
  description: "Solicite um link seguro para redefinir sua senha Ozma.",
}

export default function ForgotPasswordPage() {
  return (
    <AuthShell>
      <AuthIntro
        eyebrow="RECUPERAÇÃO DE CONTA"
        title="Vamos ajudar você a voltar."
        description="Informe o e-mail da sua conta para receber um link de redefinição."
      />
      <ForgotPasswordForm />
      <p className="auth-switch">
        Lembrou sua senha? <Link href="/login">Voltar para entrar</Link>
      </p>
    </AuthShell>
  )
}
