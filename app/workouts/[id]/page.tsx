import type { Metadata } from "next"
import { WorkoutEditor } from "@/features/workouts/presentation/components/workout-editor"

export const metadata: Metadata = { title: "Editar treino | Ozma" }

export default async function EditWorkoutPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <WorkoutEditor workoutId={id} />
}
