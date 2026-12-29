/** A marca do Ozma: três anéis concêntricos. */
export function RingsMark({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" stroke="var(--pri)" strokeWidth="3" aria-hidden="true">
      <circle cx="20" cy="20" r="17" />
      <circle cx="20" cy="20" r="11" strokeOpacity="0.7" />
      <circle cx="20" cy="20" r="5" strokeOpacity="0.45" />
    </svg>
  )
}
