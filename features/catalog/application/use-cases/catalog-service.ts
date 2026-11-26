import type { CatalogRepository } from "../ports/catalog-repository"

export function createCatalogService(repository: CatalogRepository) {
  return {
    read: (query: object) => repository.read(query),
    execute: (command: object) => repository.execute(command),
  }
}
