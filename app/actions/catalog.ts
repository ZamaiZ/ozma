"use server"

import { revalidatePath } from "next/cache"

import {
  createExerciseSchema,
  createMuscleGroupSchema,
  type CatalogField,
} from "@/features/catalog/schema"
import type { CatalogActionState } from "@/features/catalog/state"
import {
  createExercise,
  createMuscleGroup,
  getCatalogWriteMessage,
} from "@/features/catalog/server"

function getFormString(formData: FormData, key: string) {
  const value = formData.get(key)
  return typeof value === "string" ? value : ""
}

function toFieldErrors(
  issues: ReadonlyArray<{ path: readonly PropertyKey[]; message: string }>
): Partial<Record<CatalogField, string[]>> {
  const fieldErrors: Partial<Record<CatalogField, string[]>> = {}
  const allowedFields: CatalogField[] = ["name", "muscleGroupId"]

  for (const issue of issues) {
    const field = issue.path[0]
    if (typeof field !== "string" || !allowedFields.includes(field as CatalogField)) {
      continue
    }

    const knownField = field as CatalogField
    fieldErrors[knownField] ??= []
    fieldErrors[knownField]?.push(issue.message)
  }

  return fieldErrors
}

function writeFailure(code: Parameters<typeof getCatalogWriteMessage>[0]) {
  return {
    status: "error" as const,
    message: getCatalogWriteMessage(code),
  }
}

export async function createMuscleGroupAction(
  _previousState: CatalogActionState,
  formData: FormData
): Promise<CatalogActionState> {
  const parsed = createMuscleGroupSchema.safeParse({
    name: getFormString(formData, "name"),
  })

  if (!parsed.success) {
    return {
      status: "error",
      message: "Confira o nome do grupo muscular.",
      fieldErrors: toFieldErrors(parsed.error.issues),
    }
  }

  const result = await createMuscleGroup(parsed.data.name)
  if (!result.ok) return writeFailure(result.code)

  revalidatePath("/")
  revalidatePath("/admin")
  return { status: "success", message: "Grupo muscular cadastrado." }
}

export async function createExerciseAction(
  _previousState: CatalogActionState,
  formData: FormData
): Promise<CatalogActionState> {
  const parsed = createExerciseSchema.safeParse({
    name: getFormString(formData, "name"),
    muscleGroupId: getFormString(formData, "muscleGroupId"),
  })

  if (!parsed.success) {
    return {
      status: "error",
      message: "Confira o exercício e o grupo muscular selecionado.",
      fieldErrors: toFieldErrors(parsed.error.issues),
    }
  }

  const result = await createExercise(parsed.data)
  if (!result.ok) return writeFailure(result.code)

  revalidatePath("/")
  revalidatePath("/admin")
  return { status: "success", message: "Exercício cadastrado." }
}
