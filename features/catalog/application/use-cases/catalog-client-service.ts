import type { CatalogApi } from "../ports/catalog-api"

export function createCatalogClient(api: CatalogApi) {
  return {
    listCatalog: (query: Parameters<CatalogApi["listCatalog"]>[0]) =>
      api.listCatalog(query),
    listGroups: (query: Parameters<CatalogApi["listGroups"]>[0]) =>
      api.listGroups(query),
    getCatalogDetail: (...args: Parameters<CatalogApi["getCatalogDetail"]>) =>
      api.getCatalogDetail(...args),
    getCatalogHistory: (...args: Parameters<CatalogApi["getCatalogHistory"]>) =>
      api.getCatalogHistory(...args),
    setCatalogStatus: (...args: Parameters<CatalogApi["setCatalogStatus"]>) =>
      api.setCatalogStatus(...args),
    deleteCatalogRecord: (
      ...args: Parameters<CatalogApi["deleteCatalogRecord"]>
    ) => api.deleteCatalogRecord(...args),
    createInlineGroup: (...args: Parameters<CatalogApi["createInlineGroup"]>) =>
      api.createInlineGroup(...args),
    saveCatalog: (...args: Parameters<CatalogApi["saveCatalog"]>) =>
      api.saveCatalog(...args),
  }
}

export type CatalogClient = ReturnType<typeof createCatalogClient>
