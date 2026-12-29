import type { ReactNode } from 'react'
import { Reveal } from '../../../shared/motion/Reveal'
import { BrandMark } from '../../../shared/ui/BrandMark'
import { Wordmark } from '../../../shared/ui/Wordmark'
import './auth.css'

/** Moldura das telas sem sessão: um cartão pequeno no meio da névoa. Sem `title`, a marca é o título. */
export function AuthFrame({ title, children }: { title?: string; children?: ReactNode }) {
  const Brand = title ? 'p' : 'h1'
  return (
    <main className="auth">
      <Reveal className="card auth-card" y={24}>
        <Reveal className="auth-brand">
          <BrandMark size={56} />
          <Brand>
            <Wordmark height={28} />
          </Brand>
        </Reveal>
        {title && <Reveal as="h1">{title}</Reveal>}
        {children}
      </Reveal>
    </main>
  )
}
