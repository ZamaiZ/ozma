import type { CatalogEntity } from "../../application/contracts/catalog-read"

export type CatalogPanelRequest =
  | { mode: "create"; entity: CatalogEntity; groupId?: string }
  | {
      mode: "detail" | "edit"
      entity: CatalogEntity
      id: string
      confirmDelete?: boolean
    }
