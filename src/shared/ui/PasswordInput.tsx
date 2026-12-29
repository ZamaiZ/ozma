import { useState } from 'react'
import { FaEye, FaEyeSlash } from 'react-icons/fa6'

type Props = { label: string; value: string; onChange: (value: string) => void; autoComplete: 'current-password' | 'new-password' }

export function PasswordInput({ label, value, onChange, autoComplete }: Props) {
  const [show, setShow] = useState(false)
  return (
    <div className="field">
      <label>
        <span>{label}</span>
        <input type={show ? 'text' : 'password'} autoComplete={autoComplete} required value={value} onChange={(e) => onChange(e.target.value)} />
      </label>
      <button type="button" className="pw-eye" aria-label={`${show ? 'Ocultar' : 'Mostrar'} ${label.toLowerCase()}`} aria-pressed={show} onClick={() => setShow((s) => !s)}>
        {show ? <FaEyeSlash aria-hidden="true" /> : <FaEye aria-hidden="true" />}
      </button>
    </div>
  )
}
