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
  description: "Crie uma conta para acessar a Ozma.",
}

export default async function RegisterPage() {
  const auth = await getAuthService()
  if (await auth.hasValidSession()) redirect("/")

  return (
    <AuthShell>
      <AuthIntro
        eyebrow="CRIAR CONTA"
        title="Crie sua conta"
        description="Cadastre-se para acessar seus treinos."
      />
      <RegisterForm />
      <p className="auth-switch">
        Já tem uma conta? <Link href="/login">Entrar</Link>
      </p>
    </AuthShell>
  )
}
