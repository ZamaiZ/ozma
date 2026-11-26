import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"

import {
  AuthIntro,
  AuthShell,
} from "@/features/auth/presentation/components/auth-shell"
import { LoginForm } from "@/features/auth/presentation/components/auth-forms"
import { getAuthService } from "@/app/_composition/auth"
import { getPasskeyAllowedOrigins } from "@/infrastructure/supabase/config"

export const metadata: Metadata = {
  title: "Entrar | Ozma",
  description: "Acesse seu espaço pessoal na Ozma.",
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string }>
}) {
  const auth = await getAuthService()
  if (await auth.hasValidSession()) redirect("/")
  const { notice } = await searchParams
  const passkeyOrigins = getPasskeyAllowedOrigins()

  return (
    <AuthShell>
      <AuthIntro
        eyebrow="BEM-VINDO DE VOLTA"
        title="Seu espaço espera por você."
        description="Entre para continuar no seu ritmo."
      />
      <LoginForm
        notice={notice === "expired" ? "expired" : undefined}
        passkeyOrigins={passkeyOrigins}
      />
      <p className="auth-switch">
        Ainda não tem uma conta? <Link href="/register">Criar conta</Link>
      </p>
    </AuthShell>
  )
}
