import type { ReactNode } from "react"
import Link from "next/link"

import { RevealGroup, RevealItem } from "@/components/motion/reveal"
import { ThemeSelector } from "@/components/theme/theme-selector"
import { OzmaLogo } from "@/components/brand"
import styles from "../styles/home-screen.module.css"

export function HomeScreen({
  displayName,
  accountActions,
}: {
  displayName?: string
  accountActions: ReactNode
}) {
  return (
    <main className={styles.screen}>
      <header className="home-header">
        <Link
          href="/"
          aria-label="Ozma — início"
          className="home-header__brand"
        >
          <OzmaLogo variant="horizontal" theme="auto" size={132} />
        </Link>
        <div className="home-header__actions">
          <ThemeSelector compact />
          {accountActions}
        </div>
      </header>

      <div className="home-content">
        <RevealGroup mode="viewport" staggerMs={140} maxSlots={2}>
          <RevealItem className="home-heading">
            <p className="auth-eyebrow">INÍCIO</p>
            <h1>
              {displayName
                ? `Olá, ${displayName}.`
                : "Olá."}
            </h1>
            <p className="home-heading__copy">
              Painel da sua conta.
            </p>
          </RevealItem>

          <RevealItem as="section" className="home-empty">
            <div className="home-empty__art" aria-hidden="true">
              <span className="home-empty__ring home-empty__ring--outer" />
              <span className="home-empty__ring home-empty__ring--inner" />
              <OzmaLogo variant="brandmark" theme="auto" size={50} />
            </div>
            <div className="home-empty__copy">
              <p className="home-empty__eyebrow">ROTINAS</p>
              <h2 id="home-empty-title">Nenhuma rotina disponível</h2>
              <p>
                Suas rotinas aparecerão aqui quando estiverem disponíveis.
              </p>
            </div>
            <span className="home-empty__index" aria-hidden="true">
              01
            </span>
          </RevealItem>
        </RevealGroup>

        <footer className="home-footer">
          <span>
            Os dados da sua conta permanecem associados ao seu acesso.
          </span>
        </footer>
      </div>
    </main>
  )
}
