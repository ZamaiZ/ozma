import { MARK } from '../brand/geometry'

const C = MARK.box / 2

/** O símbolo do Ozma: anel aberto com um Z. */
export function BrandMark({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox={`0 0 ${MARK.box} ${MARK.box}`} fill="none" stroke="var(--pri)" strokeWidth={MARK.stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx={C} cy={C} r={MARK.ring.r} strokeDasharray={MARK.ring.dash} transform={`rotate(${MARK.ring.turn} ${C} ${C})`} />
      <path d={MARK.z.d} transform={`rotate(${MARK.z.turn} ${C} ${C})`} />
    </svg>
  )
}
