/**
 * O ícone da ideia voa do chip até o círculo dela na bandeja, num arco.
 * Sem animação no navegador, ou com movimento reduzido, nada acontece.
 */
export function fly(from: Element, findTarget: () => Element | null) {
  if (typeof from.animate !== 'function' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const start = from.getBoundingClientRect()
  const ghost = from.cloneNode(true) as HTMLElement
  ghost.classList.add('flight')
  ghost.setAttribute('aria-hidden', 'true')
  Object.assign(ghost.style, { left: `${start.left}px`, top: `${start.top}px`, width: `${start.width}px`, height: `${start.height}px` })
  document.body.appendChild(ghost)
  requestAnimationFrame(() => {
    const end = findTarget()?.getBoundingClientRect()
    if (!end) return ghost.remove()
    const x = end.left + end.width / 2 - (start.left + start.width / 2)
    const y = end.top + end.height / 2 - (start.top + start.height / 2)
    const flight = ghost.animate(
      [
        { transform: 'none', opacity: 1 },
        { transform: `translate(${x * 0.55}px, ${y * 0.55 - 36}px) scale(1.6)`, opacity: 1, offset: 0.55 },
        { transform: `translate(${x}px, ${y}px) scale(${end.width / start.width})`, opacity: 0.25 },
      ],
      { duration: 520, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
    )
    flight.onfinish = flight.oncancel = () => ghost.remove()
  })
}
