import { useId } from 'react'

const BODY = 'M14 14h12v5c0 2 8 5 8 12v55a7 7 0 0 1-7 7H13a7 7 0 0 1-7-7V31c0-7 8-10 8-12Z'

/** Uma garrafa com a água até `fill` (0 a 1). É o único desenho a trocar quando as fotos chegarem. */
export function Bottle({ fill }: { fill: number }) {
  const clip = useId()
  return (
    <svg viewBox="0 0 40 96" aria-hidden="true">
      <clipPath id={clip}>
        <path d={BODY} />
      </clipPath>
      {/* o recorte fica no grupo: no próprio retângulo ele encolheria junto com a água */}
      <g clipPath={`url(#${clip})`}>
        <rect className="bottle-water" x="0" y="14" width="40" height="79" style={{ transform: `scaleY(${fill})` }} />
      </g>
      <path className="bottle-glass" d={BODY} />
      <rect className="bottle-cap" x="13" y="4" width="14" height="9" rx="2" />
    </svg>
  )
}
