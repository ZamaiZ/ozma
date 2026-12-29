import { AnimatePresence, m } from 'motion/react'
import type { Block } from '../../domain/item'
import { blockOf } from '../blocks'

const IDEAS: Record<Block, string[]> = {
  morning: ['Acordar no horário', 'Treinar', 'Tomar sol', 'Meditar', 'Arrumar a cama'],
  afternoon: ['Caminhar', 'Alongar', 'Bloco de foco', 'Beber água'],
  night: ['Ler 10 páginas', 'Dormir no horário', 'Tela longe da cama', 'Planejar o amanhã'],
}

/** Sugestões do período escolhido. Um toque leva a ideia para a bandeja. */
export function Ideas({ block, taken, onPick }: { block: Block; taken: string[]; onPick: (title: string, orb: Element) => void }) {
  const used = new Set(taken.map((t) => t.trim().toLowerCase()))
  const list = IDEAS[block].filter((title) => !used.has(title.toLowerCase()))
  const { label, Icon } = blockOf(block)
  if (list.length === 0) return null
  return (
    <section className="ideas" aria-label={`Ideias de ${label.toLowerCase()}`}>
      <h3 className="muted">Ideias de {label.toLowerCase()}</h3>
      <div className="pills">
        <AnimatePresence initial={false} mode="popLayout">
          {list.map((title) => (
            <m.button key={title} layout type="button" className="pill idea" exit={{ opacity: 0, scale: 0.8 }} onClick={(e) => onPick(title, e.currentTarget.querySelector('.idea-orb')!)}>
              <span className="idea-orb">
                <Icon aria-hidden="true" />
              </span>
              <span>{title}</span>
            </m.button>
          ))}
        </AnimatePresence>
      </div>
    </section>
  )
}
