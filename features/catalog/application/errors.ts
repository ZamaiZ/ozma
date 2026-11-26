import type { CatalogIssue } from "./contracts/catalog-write"

export class CatalogError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly issues: CatalogIssue[] = []
  ) {
    super(message)
    this.name = "CatalogError"
  }
}
