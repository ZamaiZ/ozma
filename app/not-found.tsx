import Link from "next/link"

import { ThemeSelector } from "@/components/theme-selector"
import { buttonVariants } from "@/components/ui/button"
import { RevealGroup, RevealItem } from "@/components/motion/reveal"
import { OzmaLogo } from "@/ozma-brand-assets/web/OzmaLogo"

export default function NotFound() {
  return (
    <main className="not-found-page">
      <header className="not-found-page__header">
        <Link href="/" aria-label="Ozma — voltar ao início">
          <OzmaLogo variant="horizontal" theme="auto" size={144} />
        </Link>
        <ThemeSelector compact />
      </header>

      <div className="not-found-page__layout">
        <RevealGroup mode="viewport" staggerMs={140} maxSlots={2}>
          <RevealItem as="section" className="not-found-page__content">
            <p className="not-found-page__code" aria-label="Erro 404">
              <span aria-hidden="true">4</span>
              <span aria-hidden="true">0</span>
              <span aria-hidden="true">4</span>
            </p>
            <p className="auth-eyebrow">CAMINHO NÃO ENCONTRADO</p>
            <h1>Esta página não existe.</h1>
            <p className="not-found-page__description">
              O endereço pode ter mudado. Seu espaço continua por aqui.
            </p>
            <div className="not-found-page__actions">
              <Link href="/" className={buttonVariants({ size: "lg" })}>
                Voltar ao início
              </Link>
              <Link href="/login" className="auth-text-link">
                Ir para o login
              </Link>
            </div>
          </RevealItem>

          <RevealItem className="not-found-page__visual" ariaHidden>
            <span className="not-found-orbit not-found-orbit--outer" />
            <span className="not-found-orbit not-found-orbit--middle" />
            <span className="not-found-orbit not-found-orbit--inner" />
            <span className="not-found-orbit__point" />
            <OzmaLogo variant="brandmark" theme="auto" size={102} />
          </RevealItem>
        </RevealGroup>
      </div>

      <footer className="not-found-page__footer">
        <span>© {new Date().getFullYear()} Ozma</span>
        <span>Um passo de cada vez.</span>
      </footer>
    </main>
  )
}
