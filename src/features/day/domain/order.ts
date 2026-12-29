type Placed = { id: string; position: number }

/** Novas posições para `ids`, na ordem dada, reusando os números que esses itens já tinham. Só devolve o que mudou. */
export function reorderPositions(items: Placed[], ids: string[]): Placed[] {
  const current = new Map(items.map((i) => [i.id, i.position]))
  const known = ids.filter((id) => current.has(id))
  const slots = known.map((id) => current.get(id)!).sort((a, b) => a - b)
  // empatados não guardariam a ordem
  for (let i = 1; i < slots.length; i++) slots[i] = Math.max(slots[i], slots[i - 1] + 1)
  return known.flatMap((id, i) => (current.get(id) === slots[i] ? [] : [{ id, position: slots[i] }]))
}
