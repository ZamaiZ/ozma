import type { CatalogIssue } from "./contracts/catalog-write"

export class CatalogError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly issues: CatalogIssue[] = [],
    readonly diagnosticCode?: string,
    readonly diagnosticId?: string,
    readonly diagnosticStage?: string,
    readonly diagnosticOperation?: string,
    readonly diagnosticCategory?: string,
    readonly diagnosticCause?: string,
    readonly diagnosticReference?: string
  ) {
    super(message)
    this.name = "CatalogError"
  }
}
