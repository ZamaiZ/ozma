import type { ReactNode } from 'react'
import { Reveal } from '../../../shared/motion/Reveal'
import { RingsMark } from '../../../shared/ui/RingsMark'
import './auth.css'

/** Moldura das telas sem sessão: um cartão pequeno no meio da névoa. Sem `title`, a marca é o título. */
export function AuthFrame({ title, children }: { title?: string; children?: ReactNode }) {
  const Brand = title ? 'p' : 'h1'
  return (
    <main className="auth">
      <Reveal className="card auth-card" y={24}>
        <Reveal className="auth-brand">
          <RingsMark size={44} />
          <Brand>Ozma</Brand>
        </Reveal>
        {title && <Reveal as="h1">{title}</Reveal>}
        {children}
      </Reveal>
    </main>
  )
}
