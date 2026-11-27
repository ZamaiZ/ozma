import { z } from "zod"
import { workoutBlockKinds } from "../application/contracts/workout"

const prescriptionBlockSchema = z
  .object({
    kind: z.enum(workoutBlockKinds),
    setCount: z.number().int().min(1).max(100),
    repsMin: z.number().int().min(1).max(1000),
    repsMax: z.number().int().min(1).max(1000),
    rirTarget: z.union([z.literal(0), z.literal(1), z.literal(2)]).nullable().optional(),
  })
  .refine((block) => block.repsMax >= block.repsMin, {
    path: ["repsMax"],
    message: "O máximo precisa ser igual ou maior que o mínimo.",
  })

export const workoutDraftSchema = z
  .object({
    id: z.uuid().optional(),
    revision: z.number().int().positive().optional(),
    name: z.string().trim().min(1).max(80),
    exercises: z
      .array(
        z.object({
          exerciseId: z.uuid(),
          blocks: z.array(prescriptionBlockSchema).max(20),
        })
      )
      .min(1)
      .max(100),
  })
  .superRefine((draft, context) => {
    if (draft.id && !Number.isInteger(draft.revision)) {
      context.addIssue({
        code: "custom",
        path: ["revision"],
        message: "Atualize o plano antes de salvar as alterações.",
      })
    }

    const seen = new Set<string>()
    draft.exercises.forEach((exercise, index) => {
      if (seen.has(exercise.exerciseId)) {
        context.addIssue({
          code: "custom",
          path: ["exercises", index, "exerciseId"],
          message: "O mesmo exercício não pode aparecer duas vezes.",
        })
      }
      seen.add(exercise.exerciseId)
    })
  })

export const workoutIdSchema = z.uuid()
