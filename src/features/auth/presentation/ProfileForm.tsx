import { useEffect, useRef, useState, type FormEvent } from 'react'
import { FaCheck } from 'react-icons/fa6'
import { useToast } from '../../../shared/overlay/Toast'
import { localDay } from '../../../shared/lib/day'
import type { Profile } from '../application/ports'
import { ageOn, formatHeight, readProfileForm, type ProfileInput } from '../domain/profile'
import { useAuth } from './context'

const toInput = (p: Profile): ProfileInput => ({ name: p.name, birthDate: p.birthDate ?? '', height: formatHeight(p.heightCm) })

export function ProfileForm({ profile, onSaved }: { profile: Profile; onSaved: (profile: Profile) => void }) {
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
      if (edits.current === at) setDirty(false)
      toast('Perfil salvo.')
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
        <input type="text" autoComplete="given-name" maxLength={60} value={input.name} onChange={(e) => change('name', e.target.value)} />
      </label>
      <label className="field">
        <span>Data de nascimento</span>
        <input type="date" min="1900-01-01" max={today} value={input.birthDate} onChange={(e) => change('birthDate', e.target.value)} />
        {birth.profile.birthDate && !birth.problem && <small>{ageOn(birth.profile.birthDate, today)} anos</small>}
      </label>
      <label className="field">
        <span>Altura (m)</span>
        <input type="text" inputMode="decimal" placeholder="1,75" value={input.height} onChange={(e) => change('height', e.target.value)} />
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
