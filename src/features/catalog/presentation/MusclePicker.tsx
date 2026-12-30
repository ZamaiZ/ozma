/** Escolha dos músculos: cada toque passa de nenhum para principal, depois auxiliar. */
import { GROUPS, musclesOf, type MuscleId, type MuscleLink, type Role } from '../../../shared/lib/muscles'

const NEXT: Record<Role | 'none', Role | null> = { none: 'principal', principal: 'auxiliar', auxiliar: null }

export function MusclePicker({ value, onChange }: { value: MuscleLink[]; onChange: (value: MuscleLink[]) => void }) {
  const roleOf = (id: MuscleId) => value.find((link) => link.muscle === id)?.role

  function cycle(muscle: MuscleId) {
    const next = NEXT[roleOf(muscle) ?? 'none']
    const others = value.filter((link) => link.muscle !== muscle)
    onChange(next ? [...others, { muscle, role: next }] : others)
  }

  return (
    <>
      {GROUPS.map((group) => (
        <div key={group.id} className="picker-group" role="group" aria-label={group.name}>
          <h3>{group.name}</h3>
          <div className="pills">
            {musclesOf(group.id).map(({ id, name }) => {
              const role = roleOf(id)
              return (
                <button
                  key={id}
                  type="button"
                  className="pill picker-pill"
                  data-role={role}
                  aria-pressed={!!role}
                  aria-label={role ? `${name}: ${role}` : name}
                  onClick={() => cycle(id)}
                >
                  <span className="picker-name">{name}</span>
                  {role && (
                    <span className="picker-mark" aria-hidden="true">
                      {role === 'principal' ? 'princ.' : 'aux.'}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </div>
      ))}
    </>
  )
}
