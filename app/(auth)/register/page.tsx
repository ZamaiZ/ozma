import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"

import {
  AuthIntro,
  AuthShell,
} from "@/features/auth/presentation/components/auth-shell"
import { RegisterForm } from "@/features/auth/presentation/components/auth-forms"
import { getAuthService } from "@/app/_composition/auth"

export const metadata: Metadata = {
  title: "Criar conta | Ozma",
  description: "Crie seu espaço pessoal na Ozma.",
}

export default async function RegisterPage() {
  const auth = await getAuthService()
  if (await auth.hasValidSession()) redirect("/")

  return (
    <AuthShell>
      <AuthIntro
        eyebrow="COMECE PELO SEU RITMO"
        title="Um espaço que começa com você."
        description="Crie sua conta e prepare o terreno para a sua próxima etapa."
      />
      <RegisterForm />
      <p className="auth-switch">
        Já tem uma conta? <Link href="/login">Entrar</Link>
      </p>
    </AuthShell>
  )
}
