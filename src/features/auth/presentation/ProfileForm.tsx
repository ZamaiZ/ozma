import { useEffect, useRef, useState, type FormEvent } from 'react'
import { FaCheck } from 'react-icons/fa6'
import { useToast } from '../../../shared/overlay/Toast'
import { localDay } from '../../../shared/lib/day'
import { isoToDate, maskDate, maskHeight } from '../../../shared/lib/mask'
import type { Profile } from '../application/ports'
import { ageOn, formatHeight, readProfileForm, type ProfileInput } from '../domain/profile'
import { useAuth } from './context'

const toInput = (p: Profile): ProfileInput => ({ name: p.name, birthDate: isoToDate(p.birthDate), height: formatHeight(p.heightCm) })

type Props = {
  profile: Profile
  onSaved: (profile: Profile) => void
  /** Campo que recebe o foco quando o formulário abre numa gaveta. */
  focus?: keyof ProfileInput
  /** Gravou e não sobrou nada digitado por salvar. */
  onDone?: () => void
  onDirtyChange?: (dirty: boolean) => void
}

export function ProfileForm({ profile, onSaved, focus, onDone, onDirtyChange }: Props) {
  const { profiles } = useAuth()
  const toast = useToast()
  const [input, setInput] = useState(() => toInput(profile))
  const [dirty, setDirty] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const edits = useRef(0)
  const today = localDay(new Date())

  // outro aparelho mudou o perfil: sem edição, o formulário acompanha; com edição, não é sobrescrito
  useEffect(() => {
    if (!dirty) setInput(toInput(profile))
  }, [profile, dirty])

  useEffect(() => {
    onDirtyChange?.(dirty)
  }, [dirty, onDirtyChange])

  function change(field: keyof ProfileInput, value: string) {
    edits.current++
    setDirty(true)
    setError(null)
    setInput((current) => ({ ...current, [field]: value }))
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (pending) return
    const { profile: next, problem } = readProfileForm(input, today)
    if (problem) return setError(problem)
    setPending(true)
    const at = edits.current
    try {
      await profiles.save(next)
      onSaved(next)
      // se digitou durante a gravação, o que está na tela continua valendo
      const clean = edits.current === at
      if (clean) setDirty(false)
      toast('Perfil salvo.')
      if (clean) onDone?.()
    } catch {
      toast('Não foi possível salvar. O que você digitou continua aqui.', 'error')
    } finally {
      setPending(false)
    }
  }

  const birth = readProfileForm({ name: '', height: '', birthDate: input.birthDate }, today)

  return (
    <form className="form" onSubmit={(e) => void submit(e)}>
      <label className="field">
        <span>Nome</span>
        <input type="text" data-autofocus={focus === 'name' || undefined} autoComplete="given-name" maxLength={60} value={input.name} onChange={(e) => change('name', e.target.value)} />
      </label>
      <label className="field">
        <span>Data de nascimento</span>
        <input type="text" data-autofocus={focus === 'birthDate' || undefined} inputMode="numeric" autoComplete="bday" placeholder="dd/mm/aaaa" maxLength={10} value={input.birthDate} onChange={(e) => change('birthDate', maskDate(e.target.value))} />
        {birth.profile.birthDate && !birth.problem && <small>{ageOn(birth.profile.birthDate, today)} anos</small>}
      </label>
      <label className="field">
        <span>Altura (m)</span>
        <input type="text" data-autofocus={focus === 'height' || undefined} inputMode="numeric" placeholder="1,73" value={input.height} onChange={(e) => change('height', maskHeight(e.target.value))} />
      </label>
      {error && (
        <p role="alert" className="alert">
          {error}
        </p>
      )}
      <button type="submit" className="btn btn-primary btn-block" disabled={!dirty || pending}>
        <FaCheck aria-hidden="true" /> {pending ? 'Salvando…' : 'Salvar perfil'}
      </button>
    </form>
  )
}
