/** Miniatura da figura para um exercício, na vista que mais mostra os músculos principais. */
import { useRef } from 'react'
import { levelsOfLinks } from '../../lib/body/pixels'
import { bestView, BODY_INDEX } from '../../lib/body/views'
import type { MuscleLink } from '../../lib/muscles'
import { useTheme } from '../../theme/theme'
import { loadBody, useBodyImage, usePaint, type BodyLoader } from './images'
import './body.css'

export function BodyThumb({ links, label, load = loadBody }: { links: readonly MuscleLink[]; label: string; load?: BodyLoader }) {
  const theme = useTheme()
  const canvas = useRef<HTMLCanvasElement>(null)
  const main = links.filter((link) => link.role === 'principal')
  const { loaded } = useBodyImage(bestView((main.length ? main : links).map((link) => link.muscle)), 'thumb', load)
  usePaint(canvas, loaded?.image, { theme, levels: levelsOfLinks(links) })

  return (
    <canvas
      ref={canvas}
      className="body-thumb"
      role="img"
      aria-label={label}
      width={loaded?.image.width ?? BODY_INDEX.thumb.width}
      height={loaded?.image.height ?? BODY_INDEX.thumb.height}
    />
  )
}
