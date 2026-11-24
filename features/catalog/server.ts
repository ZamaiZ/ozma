import "server-only"

import { createSupabaseServerClient } from "@/lib/supabase/server"

export type MuscleGroupRecord = { id: string; name: string }
export type ExerciseRecord = {
  id: string
  muscleGroupId: string
  name: string
}

export type CatalogData = {
  available: boolean
  groups: MuscleGroupRecord[]
  exercises: ExerciseRecord[]
}

export type CatalogWriteCode =
  | "unauthenticated"
  | "forbidden"
  | "duplicate_group"
  | "duplicate_exercise"
  | "invalid_group"
  | "unavailable"

export type CatalogWriteResult =
  | { ok: true }
  | { ok: false; code: CatalogWriteCode }

type AdminClientResult =
  | {
      ok: true
      supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>
    }
  | { ok: false; code: "unauthenticated" | "forbidden" | "unavailable" }

async function getAdminClient(): Promise<AdminClientResult> {
  try {
    const supabase = await createSupabaseServerClient()
    const { data: claimsData, error: claimsError } = await supabase.auth.getClaims()
    const subject = claimsData?.claims?.sub

    if (claimsError || typeof subject !== "string") {
      return { ok: false, code: "unauthenticated" }
    }

    const { data: isAdmin, error: roleError } = await supabase.rpc(
      "is_platform_admin"
    )

    if (roleError || typeof isAdmin !== "boolean") {
      return { ok: false, code: "unavailable" }
    }

    if (!isAdmin) return { ok: false, code: "forbidden" }

    return { ok: true, supabase }
  } catch {
    return { ok: false, code: "unavailable" }
  }
}

export async function isPlatformAdmin() {
  const result = await getAdminClient()
  return result.ok
}

export async function getCatalog(): Promise<CatalogData> {
  try {
    const supabase = await createSupabaseServerClient()
    const [groupsResult, exercisesResult] = await Promise.all([
      supabase.from("muscle_groups").select("id, name").order("name"),
      supabase
        .from("exercises")
        .select("id, muscle_group_id, name")
        .order("name"),
    ])

    if (groupsResult.error || exercisesResult.error) {
      return { available: false, groups: [], exercises: [] }
    }

    return {
      available: true,
      groups: (groupsResult.data ?? []).map((row) => ({
        id: row.id,
        name: row.name,
      })),
      exercises: (exercisesResult.data ?? []).map((row) => ({
        id: row.id,
        muscleGroupId: row.muscle_group_id,
        name: row.name,
      })),
    }
  } catch {
    return { available: false, groups: [], exercises: [] }
  }
}

export async function createMuscleGroup(
  name: string
): Promise<CatalogWriteResult> {
  const access = await getAdminClient()
  if (!access.ok) return { ok: false as const, code: access.code }

  const { error } = await access.supabase
    .from("muscle_groups")
    .insert({ name })

  if (!error) return { ok: true as const }
  if (error.code === "23505") {
    return { ok: false as const, code: "duplicate_group" }
  }
  if (error.code === "42501") return { ok: false as const, code: "forbidden" }
  return { ok: false as const, code: "unavailable" }
}

export async function createExercise(input: {
  name: string
  muscleGroupId: string
}): Promise<CatalogWriteResult> {
  const access = await getAdminClient()
  if (!access.ok) return { ok: false as const, code: access.code }

  const { error } = await access.supabase.from("exercises").insert({
    name: input.name,
    muscle_group_id: input.muscleGroupId,
  })

  if (!error) return { ok: true as const }
  if (error.code === "23505") {
    return { ok: false as const, code: "duplicate_exercise" }
  }
  if (error.code === "23503") return { ok: false as const, code: "invalid_group" }
  if (error.code === "42501") return { ok: false as const, code: "forbidden" }
  return { ok: false as const, code: "unavailable" }
}

export function getCatalogWriteMessage(code: CatalogWriteCode) {
  switch (code) {
    case "unauthenticated":
      return "Sua sessão expirou. Entre novamente para continuar."
    case "forbidden":
      return "Somente o administrador pode cadastrar itens no catálogo."
    case "duplicate_group":
      return "Esse grupo muscular já está cadastrado."
    case "duplicate_exercise":
      return "Esse exercício já está cadastrado nesse grupo."
    case "invalid_group":
      return "O grupo selecionado não está disponível. Atualize a página e tente novamente."
    case "unavailable":
      return "Não foi possível salvar agora. Tente novamente em instantes."
  }

  return "Não foi possível salvar agora. Tente novamente em instantes."
}
