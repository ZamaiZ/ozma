import type { ReactNode } from "react"
import { FaFolder } from "react-icons/fa6"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"

export function StatusBadge({
  active,
  label,
}: {
  active: boolean
  label?: string
}) {
  return (
    <span className="mg-badge" data-active={active}>
      <i />
      {label ?? (active ? "Ativo" : "Inativo")}
    </span>
  )
}

export function ManagementEmpty({
  title,
  description,
  action,
}: {
  title: string
  description?: string
  action?: ReactNode
}) {
  return (
    <div className="mg-empty">
      <span aria-hidden="true" className="mg-empty-symbol">
        <FaFolder />
      </span>
      <h3>{title}</h3>
      {description && <p>{description}</p>}
      {action}
    </div>
  )
}

export function ListError({
  error,
  retry,
}: {
  error: string
  retry: () => void
}) {
  return (
    <div className="mg-error" role="alert">
      <span>{error}</span>
      <Button variant="outline" onClick={retry}>
        Tentar novamente
      </Button>
    </div>
  )
}

export function ListSkeleton({ cards = false }: { cards?: boolean }) {
  return (
    <div
      className={cards ? "mg-cards" : "mg-skeleton-table"}
      role="status"
      aria-label="Carregando registros"
    >
      {Array.from({ length: cards ? 3 : 6 }, (_, i) => (
        <Skeleton
          key={i}
          className={cards ? "h-44 rounded-xl" : "h-12 w-full"}
        />
      ))}
    </div>
  )
}
