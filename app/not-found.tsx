import Link from "next/link"

import { ThemeSelector } from "@/components/theme/theme-selector"
import { buttonVariants } from "@/components/ui/button"
import { OzmaLogo } from "@/components/brand"
import styles from "./not-found.module.css"

export default function NotFound() {
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <Link href="/" aria-label="Ozma — voltar ao início">
          <OzmaLogo variant="horizontal" theme="auto" size={144} />
        </Link>
        <ThemeSelector compact />
      </header>

      <div className={styles.layout}>
        <section className={styles.content}>
          <p className={styles.code}>
            <span
              className={`${styles.codeDigit} ${styles.digitRise}`}
              aria-hidden="true"
            >
              4
            </span>
            <span
              className={`${styles.codeDigit} ${styles.digitFocus}`}
              aria-hidden="true"
            >
              0
            </span>
            <span
              className={`${styles.codeDigit} ${styles.digitSettle}`}
              aria-hidden="true"
            >
              4
            </span>
            <span className="sr-only">Erro 404</span>
          </p>
          <div className={styles.details}>
            <p className={styles.eyebrow}>CAMINHO NÃO ENCONTRADO</p>
            <h1>Esta página não existe.</h1>
            <p className={styles.description}>
              O endereço pode ter mudado. Seu espaço continua por aqui.
            </p>
            <div className={styles.actions}>
              <Link href="/" className={buttonVariants({ size: "lg" })}>
                Voltar ao início
              </Link>
              <Link href="/login" className={styles.loginLink}>
                Ir para o login
              </Link>
            </div>
          </div>
        </section>

        <div className={styles.visual} aria-hidden="true">
          <span className={`${styles.orbit} ${styles.orbitOuter}`} />
          <span className={`${styles.orbit} ${styles.orbitMiddle}`} />
          <span className={`${styles.orbit} ${styles.orbitInner}`} />
          <span className={styles.orbitPoint} />
          <OzmaLogo
            className={styles.mark}
            variant="brandmark"
            theme="auto"
            size={102}
          />
        </div>
      </div>

      <footer className={styles.footer}>
        <span>© {new Date().getFullYear()} Ozma</span>
        <span>Não se perca.</span>
      </footer>
    </main>
  )
}
