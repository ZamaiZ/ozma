import type { Metadata } from "next"
import { CatalogWorkspace } from "@/features/catalog/presentation/components/catalog-workspace"
import { CatalogClientComposition } from "@/app/_composition/catalog-client"

export const metadata: Metadata = {
  title: "Exercícios | Ozma",
  description: "Gestão de exercícios e grupos musculares.",
}
export default function ExercisesPage() {
  return (
    <CatalogClientComposition>
      <CatalogWorkspace />
    </CatalogClientComposition>
  )
}
