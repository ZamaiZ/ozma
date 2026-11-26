import type { ReactNode } from "react"
import Link from "next/link"

import { OzmaLogo } from "@/components/brand"
import { ThemeSelector } from "@/components/theme/theme-selector"
import { RevealGroup, RevealItem } from "@/components/motion/reveal"
import styles from "../styles/auth-shell.module.css"

export function AuthIntro({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string
  title: string
  description: string
}) {
  return (
    <div className="auth-intro">
      <RevealGroup mode="sequence" staggerMs={100} maxSlots={2}>
        <RevealItem className="auth-eyebrow">{eyebrow}</RevealItem>
        <RevealItem as="article">
          <h1>{title}</h1>
          <p className="auth-copy">{description}</p>
        </RevealItem>
      </RevealGroup>
    </div>
  )
}

export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <main className={styles.layout}>
      <aside className="auth-brand-panel" aria-label="Ozma">
        <div className="auth-brand-panel__rings" aria-hidden="true">
          <span className="auth-orbit auth-orbit--outer" />
          <span className="auth-orbit auth-orbit--middle" />
          <span className="auth-orbit auth-orbit--inner" />
          <span className="auth-orbit__point" />
          <OzmaLogo
            variant="brandmark"
            theme="dark"
            size={92}
            aria-hidden="true"
            focusable="false"
            className="auth-brand-panel__mark"
          />
        </div>

        <div className="auth-brand-panel__content">
          <Link href="/login" aria-label="Ozma — entrar">
            <OzmaLogo variant="horizontal" theme="dark" size={174} />
          </Link>
        </div>
      </aside>

      <section className="auth-stage" aria-label="Acesso à Ozma">
        <header className="auth-stage__topbar">
          <Link
            href="/login"
            className="auth-stage__mobile-brand"
            aria-label="Ozma — entrar"
          >
            <OzmaLogo variant="horizontal" theme="auto" size={116} />
          </Link>
          <ThemeSelector compact />
        </header>

        <div className="auth-stage__body">
          <div className="auth-stage__content">{children}</div>
        </div>

        <footer className="auth-stage__footer">
          <span>© {new Date().getFullYear()} Ozma</span>
          <span>Um espaço só seu.</span>
        </footer>
      </section>
    </main>
  )
}
