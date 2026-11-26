import type { Metadata } from "next"
import { WorkoutEditor } from "@/features/workouts/presentation/components/workout-editor"

export const metadata: Metadata = { title: "Novo treino | Ozma" }

export default function NewWorkoutPage() {
  return <WorkoutEditor />
}
