import { WORD } from '../brand/geometry'

/** O nome "ozma" desenhado; segue a cor do texto. */
export function Wordmark({ height }: { height: number }) {
  return (
    <svg width={(height * WORD.width) / WORD.height} height={height} viewBox={`0 0 ${WORD.width} ${WORD.height}`} fill="none" stroke="currentColor" strokeWidth={WORD.stroke} strokeLinecap="round" strokeLinejoin="round" role="img" aria-label="Ozma">
      {WORD.circles.map((circle) => (
        <circle key={circle.cx} {...circle} />
      ))}
      {WORD.paths.map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  )
}
