import { z } from "zod"

const nameSchema = z
  .string()
  .trim()
  .min(2, "Use pelo menos 2 caracteres.")

export const createMuscleGroupSchema = z.object({
  name: nameSchema.max(80, "O nome deve ter no máximo 80 caracteres."),
})

export const createExerciseSchema = z.object({
  name: nameSchema.max(120, "O nome deve ter no máximo 120 caracteres."),
  muscleGroupId: z.string().uuid("Selecione um grupo muscular."),
})

export type CreateMuscleGroupInput = z.infer<typeof createMuscleGroupSchema>
export type CreateExerciseInput = z.infer<typeof createExerciseSchema>
export type CatalogField = "name" | "muscleGroupId"
