import type { CatalogField } from "./schema"

export type CatalogActionState = {
  status: "idle" | "success" | "error"
  message?: string
  fieldErrors?: Partial<Record<CatalogField, string[]>>
}

export const initialCatalogActionState: CatalogActionState = {
  status: "idle",
}
