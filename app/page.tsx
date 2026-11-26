import type { Metadata } from "next"
import { LuHouse } from "react-icons/lu"
import { AuthenticatedShell } from "@/app/_composition/authenticated-shell"
import { SidebarCollapseButton } from "@/components/layout/sidebar-collapse-button"
export const metadata: Metadata = { title: "Início | Ozma" }
export default function HomePage() {
  return (
    <AuthenticatedShell>
      <h1 className="sr-only">Início</h1>
      <div className="ozma-home-header">
        <SidebarCollapseButton />
        <LuHouse aria-hidden="true" />
        <span>Início</span>
      </div>
    </AuthenticatedShell>
  )
}
