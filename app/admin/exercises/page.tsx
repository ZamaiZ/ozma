import type { Metadata } from "next"
import { CatalogWorkspace } from "@/components/catalog/catalog-workspace"

export const metadata: Metadata = { title: "Exercícios | Ozma", description: "Gestão de exercícios e grupos musculares." }
export default function ExercisesPage() { return <CatalogWorkspace /> }
