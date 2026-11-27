import type {
  CatalogEntity,
  CatalogGroup,
  CatalogHistoryPage,
  CatalogPage,
  CatalogQuery,
  CatalogRecord,
} from "../contracts/catalog-read"
import type {
  CatalogSaveInput,
  CatalogSaveResult,
  CatalogUploadProgress,
} from "../contracts/catalog-write"

export interface CatalogApi {
  listCatalog(query: CatalogQuery): Promise<CatalogPage>
  listGroups(
    query: Omit<CatalogQuery, "entity">
  ): Promise<CatalogPage<CatalogGroup>>
  getCatalogDetail(entity: CatalogEntity, id: string): Promise<CatalogRecord>
  getCatalogHistory(
    entity: CatalogEntity,
    id: string,
    cursor?: string | null
  ): Promise<CatalogHistoryPage>
  setCatalogStatus(
    entity: CatalogEntity,
    id: string,
    isActive: boolean,
    revision: number
  ): Promise<void>
  deleteCatalogRecord(
    entity: CatalogEntity,
    id: string,
    revision: number
  ): Promise<void>
  createInlineGroup(name: string): Promise<CatalogGroup>
  saveCatalog(
    input: CatalogSaveInput,
    files?: Record<string, { source: File; poster: File | null }>,
    onProgress?: (clientId: string, progress: CatalogUploadProgress) => void
  ): Promise<CatalogSaveResult>
}
