import { FaPen, FaPlus } from 'react-icons/fa6'
import { localDay } from '../../../shared/lib/day'
import { initials } from '../../../shared/lib/initials'
import type { Profile } from '../application/ports'
import { ageOn, formatHeight, type ProfileInput } from '../domain/profile'

/* Um anel por informação, de fora para dentro. */
const RINGS: { field: keyof ProfileInput; radius: number; label: string; filled: (p: Profile) => boolean }[] = [
  { field: 'name', radius: 56, label: 'Nome', filled: (p) => !!p.name },
  { field: 'birthDate', radius: 49, label: 'Nascimento', filled: (p) => !!p.birthDate },
  { field: 'height', radius: 42, label: 'Altura', filled: (p) => p.heightCm !== null },
]

type Props = {
  profile: Profile
  email: string
  /** `focus` diz em qual campo a gaveta deve começar. */
  onEdit: (focus?: keyof ProfileInput) => void
}

/** Quem é você: os anéis se completam conforme o perfil é preenchido. */
export function ProfileHero({ profile, email, onEdit }: Props) {
  const done = RINGS.filter((r) => r.filled(profile)).length
  const facts = [
    profile.birthDate && `${ageOn(profile.birthDate, localDay(new Date()))} anos`,
    profile.heightCm !== null && `${formatHeight(profile.heightCm)} m`,
  ].filter(Boolean)

  return (
    <>
      <div className="id-art" role="img" aria-label={`Perfil: ${done} de ${RINGS.length} preenchidos`} data-full={done === RINGS.length || undefined}>
        <svg viewBox="0 0 120 120" aria-hidden="true">
          {RINGS.map((ring) => (
            <g key={ring.field}>
              <circle className="id-track" cx="60" cy="60" r={ring.radius} />
              <circle className="id-ring" cx="60" cy="60" r={ring.radius} pathLength={100} data-on={ring.filled(profile) || undefined} />
            </g>
          ))}
        </svg>
        <span className="id-initials" aria-hidden="true">
          {initials(profile.name || email)}
        </span>
      </div>
      <div className="id-text">
        <h2>{profile.name || 'Sem nome ainda'}</h2>
        {email && <p className="muted">{email}</p>}
        <ul className="id-facts">
          {facts.map((fact) => (
            <li key={fact as string} className="id-pill">
              {fact}
            </li>
          ))}
          {RINGS.filter((r) => !r.filled(profile)).map((r) => (
            <li key={r.field}>
              <button type="button" className="id-missing" aria-label={`Adicionar ${r.label.toLowerCase()}`} onClick={() => onEdit(r.field)}>
                <FaPlus aria-hidden="true" />
                {r.label}
              </button>
            </li>
          ))}
        </ul>
      </div>
      <button type="button" className="btn btn-ghost id-edit" onClick={() => onEdit()}>
        <FaPen aria-hidden="true" />
        Editar perfil
      </button>
    </>
  )
}
