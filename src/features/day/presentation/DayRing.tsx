const R = 32
const LENGTH = 2 * Math.PI * R

/** Quanto dos essenciais do dia já foi feito. */
export function DayRing({ done, total }: { done: number; total: number }) {
  return (
    <div className="day-ring" role="img" aria-label={`${done} de ${total} essenciais feitos`}>
      <svg viewBox="0 0 76 76" aria-hidden="true">
        <circle cx="38" cy="38" r={R} />
        <circle className="fill" cx="38" cy="38" r={R} strokeDasharray={LENGTH} strokeDashoffset={LENGTH * (1 - done / total)} />
      </svg>
      <span>
        {done}/{total}
      </span>
    </div>
  )
}
