import { dateToISO } from '../../../shared/lib/mask'

export type Profile = { name: string; birthDate: string | null; heightCm: number | null }

/** O que foi digitado, como está nos campos: a data em `dd/mm/aaaa`, a altura em metros. */
export type ProfileInput = { name: string; birthDate: string; height: string }

/** Anos completos; datas em `AAAA-MM-DD`. */
export function ageOn(birthDate: string, today: string): number {
  const years = Number(today.slice(0, 4)) - Number(birthDate.slice(0, 4))
  return today.slice(5) < birthDate.slice(5) ? years - 1 : years
}

/** Altura em centímetros, digitada em metros ("1,75") ou centímetros ("175"). `null` se não for um número. */
export function parseHeight(input: string): number | null {
  const text = input.trim().replace(',', '.')
  if (!/^\d+(\.\d+)?$/.test(text)) return null
  const value = Number(text)
  return Math.round(value < 3 ? value * 100 : value)
}

export const formatHeight = (cm: number | null) => (cm === null ? '' : (cm / 100).toFixed(2).replace('.', ','))

/** O que impede gravar, ou `null`. */
export function validateProfile(profile: Profile, today: string): string | null {
  const { name, birthDate, heightCm } = profile
  if (name.length > 60) return 'O nome vai até 60 caracteres.'
  if (birthDate !== null && birthDate > today) return 'A data de nascimento está no futuro.'
  if (birthDate !== null && birthDate < '1900-01-01') return 'Confira a data de nascimento.'
  if (heightCm !== null && (heightCm < 100 || heightCm > 250)) return 'A altura vai de 1,00 a 2,50 m.'
  return null
}

export function readProfileForm(input: ProfileInput, today: string): { profile: Profile; problem: string | null } {
  const typed = input.birthDate.trim()
  const profile = { name: input.name.trim(), birthDate: typed ? dateToISO(typed) : null, heightCm: parseHeight(input.height) }
  const badHeight = input.height.trim() !== '' && profile.heightCm === null
  const badDate = typed !== '' && profile.birthDate === null
  const problem = badHeight ? 'Informe a altura em metros, como 1,75.' : badDate ? 'Informe a data como 31/12/1990.' : validateProfile(profile, today)
  return { profile, problem }
}
