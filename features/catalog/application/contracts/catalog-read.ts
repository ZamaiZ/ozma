export type CatalogEntity = "group" | "exercise"
export type CatalogStatus = "active" | "inactive"
export type CatalogSort =
  "name" | "muscleGroupName" | "exerciseCount" | "isActive"

export type CatalogMedia = {
  id: string
  url: string
  thumbnailUrl: string | null
  thumbnailMimeType: string | null
  kind: "image" | "gif" | "video"
  name: string
  size: number
  mimeType: string
}

type BaseRecord = {
  id: string
  name: string
  isActive: boolean
  revision: number
  canDelete: boolean
}

export type CatalogGroup = BaseRecord & {
  entity: "group"
  exerciseCount: number
}

export type CatalogExercise = BaseRecord & {
  entity: "exercise"
  muscleGroupId: string
  muscleGroupName: string
  groupIsActive: boolean
  media: CatalogMedia | null
}

export type CatalogRecord = CatalogGroup | CatalogExercise

export type CatalogQuery = {
  entity: CatalogEntity
  search?: string
  status?: CatalogStatus
  page?: number
  pageSize?: number
  sortBy?: CatalogSort
  sortDirection?: "asc" | "desc"
  groupId?: string
  grid?: boolean
}

export type CatalogPage<T = CatalogRecord> = {
  rows: T[]
  total: number
  page: number
  pageSize: number
  hasMore: boolean
}

export type CatalogHistoryEvent = {
  id: string
  actorName: string
  createdAt: string
  changes: {
    field: string
    before: string | boolean | null
    after: string | boolean | null
  }[]
}

export type CatalogHistoryPage = {
  rows: CatalogHistoryEvent[]
  nextCursor: string | null
}
