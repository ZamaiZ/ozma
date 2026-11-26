import type { ReactNode } from "react"
import { SidebarCollapseButton } from "@/components/layout/sidebar-collapse-button"

export function ManagementHeader({
  title,
  breadcrumb,
  actions,
}: {
  title: string
  breadcrumb: ReactNode
  actions: ReactNode
}) {
  return (
    <header className="mg-header">
      <h1 className="sr-only">{title}</h1>
      <div className="mg-header__primary">
        <SidebarCollapseButton />
        <nav aria-label="Caminho da página">{breadcrumb}</nav>
      </div>
      <div className="mg-actions">{actions}</div>
    </header>
  )
}
