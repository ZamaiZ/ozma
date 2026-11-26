import type { Metadata } from "next"
import { WorkoutLibrary } from "@/features/workouts/presentation/components/workout-library"

export const metadata: Metadata = { title: "Treinos | Ozma" }

export default function WorkoutsPage() {
  return <WorkoutLibrary />
}
