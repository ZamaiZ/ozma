import type { Metadata } from "next"
import { TrainingWorkspace } from "@/features/workouts/presentation/components/training-workspace"

export const metadata: Metadata = { title: "Treinar | Ozma" }

export default function TrainingPage() {
  return <TrainingWorkspace />
}
