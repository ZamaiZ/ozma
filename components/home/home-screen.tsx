import Link from "next/link"

import { LogoutForm } from "@/components/auth/auth-forms"
import { RevealGroup, RevealItem } from "@/components/motion/reveal"
import { ThemeSelector } from "@/components/theme-selector"
import { OzmaLogo } from "@/ozma-brand-assets/web/OzmaLogo"

export function HomeScreen({ displayName }: { displayName?: string }) {
  return (
    <main className="home-screen">
      <header className="home-header">
        <Link href="/" aria-label="Ozma — início" className="home-header__brand">
          <OzmaLogo variant="horizontal" theme="auto" size={132} />
        </Link>
        <div className="home-header__actions">
          <ThemeSelector compact />
          <LogoutForm />
        </div>
      </header>

      <div className="home-content">
        <RevealGroup mode="viewport" staggerMs={140} maxSlots={2}>
          <RevealItem className="home-heading">
            <p className="auth-eyebrow">SEU ESPAÇO</p>
            <h1>
              {displayName ? `Olá, ${displayName}.` : "Olá. Que bom ter você aqui."}
            </h1>
            <p className="home-heading__copy">
              Este espaço é seu. A Ozma vai acompanhar o seu ritmo, uma etapa de cada vez.
            </p>
          </RevealItem>

          <RevealItem as="section" className="home-empty">
            <div className="home-empty__art" aria-hidden="true">
              <span className="home-empty__ring home-empty__ring--outer" />
              <span className="home-empty__ring home-empty__ring--inner" />
              <OzmaLogo variant="brandmark" theme="auto" size={50} />
            </div>
            <div className="home-empty__copy">
              <p className="home-empty__eyebrow">UM COMEÇO COM CALMA</p>
              <h2 id="home-empty-title">Seu espaço está pronto.</h2>
              <p>
                Quando sua rotina estiver disponível, ela aparecerá aqui. Por enquanto,
                você já tem um lugar só seu para começar.
              </p>
            </div>
            <span className="home-empty__index" aria-hidden="true">01</span>
          </RevealItem>
        </RevealGroup>

        <footer className="home-footer">
          <span>Seu percurso é pessoal.</span>
          <span>Os dados da sua conta permanecem associados ao seu acesso.</span>
        </footer>
      </div>
    </main>
  )
}
