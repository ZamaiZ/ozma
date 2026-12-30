/**
 * Dos ponteiros aos movimentos. Um dedo gira só na horizontal (a vertical é da rolagem da
 * página), o mouse também inclina, dois dedos movem e aproximam.
 */
export type Pointer = { id: number; x: number; y: number; time: number; mouse: boolean; panning?: boolean }

export type Action =
  | { type: 'rotate'; dx: number; dy: number }
  | { type: 'pan'; dx: number; dy: number }
  | { type: 'zoom'; factor: number; x: number; y: number }
  | { type: 'tap'; x: number; y: number }
  | { type: 'spin'; dx: number }

/** Toque: menos que isto de movimento e de duração. */
const TAP_DISTANCE = 8
const TAP_TIME = 500
/** Soltar até este tempo depois do último movimento deixa o embalo. */
const SPIN_TIME = 60

export function gestures() {
  const active = new Map<number, Pointer>()
  /** `turning` fica em null enquanto o dedo ainda não disse para onde vai. */
  let start: { at: Pointer; moved: number; dx: number; when: number; many: boolean; turning: boolean | null } | null = null

  return {
    down(p: Pointer): void {
      active.set(p.id, p)
      if (active.size === 1) start = { at: p, moved: 0, dx: 0, when: -Infinity, many: false, turning: null }
      else if (start) start.many = true
    },

    move(p: Pointer): Action[] {
      const was = active.get(p.id)
      if (!was) return []
      active.set(p.id, p)
      let dx = p.x - was.x
      let dy = p.y - was.y
      if (active.size === 1) {
        if (start) {
          start.moved += Math.hypot(dx, dy)
          start.dx = dx
          start.when = p.time
          // até passar a folga do toque pode ser um toque; um dedo que sai na vertical é da rolagem da página
          if (!start.many && start.turning === null) {
            const tx = p.x - start.at.x
            const ty = p.y - start.at.y
            if (Math.hypot(tx, ty) < TAP_DISTANCE) return []
            start.turning = p.mouse || Math.abs(tx) > Math.abs(ty)
            // o primeiro movimento leva o caminho desde o começo, sem atraso
            dx = tx
            dy = ty
          }
          if (!start.many && !start.turning) return []
        }
        return p.panning ? [{ type: 'pan', dx, dy }] : [{ type: 'rotate', dx, dy: p.mouse ? dy : 0 }]
      }
      if (active.size !== 2) return []
      const other = [...active.values()].find((o) => o.id !== p.id)!
      const before = Math.hypot(was.x - other.x, was.y - other.y)
      const actions: Action[] = [{ type: 'pan', dx: dx / 2, dy: dy / 2 }]
      if (before > TAP_DISTANCE)
        actions.push({ type: 'zoom', factor: Math.hypot(p.x - other.x, p.y - other.y) / before, x: (p.x + other.x) / 2, y: (p.y + other.y) / 2 })
      return actions
    },

    /** `cancelled`: o navegador tomou o gesto (a página começou a rolar). */
    up(p: Pointer, cancelled: boolean): Action[] {
      if (!active.delete(p.id) || active.size || !start) return []
      const { at, moved, dx, when, many, turning } = start
      start = null
      if (cancelled || many) return []
      if (Math.max(moved, Math.hypot(p.x - at.x, p.y - at.y)) < TAP_DISTANCE && p.time - at.time < TAP_TIME) return [{ type: 'tap', x: at.x, y: at.y }]
      return turning && p.time - when < SPIN_TIME && !at.panning ? [{ type: 'spin', dx }] : []
    },
  }
}
