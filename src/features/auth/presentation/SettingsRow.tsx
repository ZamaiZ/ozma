import type { ReactNode } from 'react'
import type { IconType } from 'react-icons'
import { FaChevronRight } from 'react-icons/fa6'

type Props = {
  icon: IconType
  title: string
  hint?: string
  value?: ReactNode
  danger?: boolean
  /** Sem `onClick` a linha só mostra: o controle, se houver, vem em `value`. */
  onClick?: () => void
}

export function SettingsRow({ icon: Icon, title, hint, value, danger, onClick }: Props) {
  const content = (
    <>
      <span className="set-orb" aria-hidden="true">
        <Icon />
      </span>
      <span className="set-text">
        <span>{title}</span>
        {hint && <small>{hint}</small>}
      </span>
      {value !== undefined && <span className="set-value">{value}</span>}
    </>
  )
  return (
    <li className={danger ? 'is-danger' : undefined}>
      {onClick ? (
        <button type="button" className="set-row" onClick={onClick}>
          {content}
          <FaChevronRight className="set-go" aria-hidden="true" />
        </button>
      ) : (
        <div className="set-row">{content}</div>
      )}
    </li>
  )
}
