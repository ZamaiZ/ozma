"use client"

import type {
  CatalogEntity,
  CatalogGroup,
  CatalogHistoryPage,
  CatalogPage,
  CatalogQuery,
  CatalogRecord,
} from "@/features/catalog/application/contracts/catalog-read"
import { command, read } from "./catalog-request"

export function listCatalog(query: CatalogQuery) {
  return read<CatalogPage>("list", query)
}
export function listGroups(query: Omit<CatalogQuery, "entity">) {
  return read<CatalogPage<CatalogGroup>>("list", { ...query, entity: "group" })
}
export function getCatalogDetail(entity: CatalogEntity, id: string) {
  return read<CatalogRecord>("detail", { entity, id })
}
export function getCatalogHistory(
  entity: CatalogEntity,
  id: string,
  cursor?: string | null
) {
  return read<CatalogHistoryPage>("history", {
    entity,
    id,
    cursor: cursor ?? undefined,
  })
}
export async function setCatalogStatus(
  entity: CatalogEntity,
  id: string,
  isActive: boolean,
  revision: number
) {
  await command("status", { entity, id, isActive, revision })
}
export async function deleteCatalogRecord(
  entity: CatalogEntity,
  id: string,
  revision: number
) {
  await command("delete", { entity, id, revision })
}
export function createInlineGroup(name: string) {
  return command<CatalogGroup>("inline", { name })
}
