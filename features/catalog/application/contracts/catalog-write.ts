import type { CatalogEntity } from "./catalog-read"

export type CatalogSaveItem = {
  clientId: string
  id?: string
  revision?: number
  name: string
  muscleGroupId?: string
  mediaIntent?: "keep" | "remove" | "replace"
}

export type CatalogSaveInput = {
  entity: CatalogEntity
  operationId: string
  items: CatalogSaveItem[]
}

export type CatalogSaveResult = {
  items: { clientId: string; id: string }[]
}

export type CatalogUploadProgress = number | "converting"

export type CatalogIssue = {
  clientId?: string
  field?: "name" | "muscleGroupId" | "media" | "revision"
  message: string
}
