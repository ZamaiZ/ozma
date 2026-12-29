import { FaPlus } from 'react-icons/fa6'
import { Reveal } from '../../../shared/motion/Reveal'
import { BrandMark } from '../../../shared/ui/BrandMark'

/** Antes do primeiro item: o convite para montar a rotina. */
export function FirstAccess({ onStart }: { onStart: () => void }) {
  return (
    <Reveal as="section" className="card first">
      <BrandMark size={72} />
      <h2>Comece com até 3 essenciais</h2>
      <p className="muted">São o mínimo de um bom dia. Dá para trocar depois.</p>
      <button type="button" className="btn btn-primary btn-block" onClick={onStart}>
        <FaPlus aria-hidden="true" /> Montar minha rotina
      </button>
    </Reveal>
  )
}
