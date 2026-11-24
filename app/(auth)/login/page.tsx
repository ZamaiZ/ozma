import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"

import { AuthIntro, AuthShell } from "@/components/auth/auth-shell"
import { LoginForm } from "@/components/auth/auth-forms"
import { hasValidSession } from "@/features/auth/server"

export const metadata: Metadata = {
  title: "Entrar | Ozma",
  description: "Acesse seu espaço pessoal na Ozma.",
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string }>
}) {
  if (await hasValidSession()) redirect("/")
  const { notice } = await searchParams

  return (
    <AuthShell>
      <AuthIntro
        eyebrow="BEM-VINDO DE VOLTA"
        title="Seu espaço espera por você."
        description="Entre para continuar no seu ritmo."
      />
      <LoginForm notice={notice === "expired" ? "expired" : undefined} />
      <p className="auth-switch">
        Ainda não tem uma conta? <Link href="/register">Criar conta</Link>
      </p>
    </AuthShell>
  )
}
