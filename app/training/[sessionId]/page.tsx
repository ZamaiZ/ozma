import type { Metadata } from "next"
import { WorkoutExecutionScreen } from "@/features/workouts/presentation/components/workout-execution-screen"

export const metadata: Metadata = { title: "Execução de treino | Ozma" }

export default async function WorkoutExecutionPage({
  params,
}: {
  params: Promise<{ sessionId: string }>
}) {
  const { sessionId } = await params
  return <WorkoutExecutionScreen sessionId={sessionId} />
}
