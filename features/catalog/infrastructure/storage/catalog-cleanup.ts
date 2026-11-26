import "server-only"

import { CatalogError } from "@/features/catalog/application/errors"
import {
  catalogMediaBucket,
  catalogMediaStagingBucket,
} from "@/features/catalog/config/storage"
import {
  catalogUnavailable,
  catalogUnavailableAt,
} from "../supabase/catalog-admin"
import { catalogStorageService } from "./catalog-storage-client"

async function cleanupUnreferencedCatalogMedia() {
  const service = catalogStorageService()
  let removedCount = 0
  for (let batch = 0; batch < 100; batch += 1) {
    const candidates = await service.rpc("catalog_cleanup_candidates")
    if (candidates.error) throw catalogUnavailable()
    const paths = (candidates.data as { path: string }[]).map(
      (row) => row.path
    )
    if (!paths.length) break

    const stagingSources = Array.from(
      new Set(
        paths.flatMap((path) => {
          const uploadBase = path.match(
            /^([0-9a-f-]{36}\/[0-9a-f-]{36}\/[0-9a-f-]{36})\/(?:original\.(?:gif|mp4|webm)|poster\.webm)$/i
          )?.[1]
          return uploadBase ? [`${uploadBase}/source`] : []
        })
      )
    )
    let removedStagingCount = 0
    if (stagingSources.length) {
      const staging = service.storage.from(catalogMediaStagingBucket)
      const existingSources: string[] = []
      for (const path of stagingSources) {
        const exists = await staging.exists(path)
        if (exists.error) {
          const code = "code" in exists.error ? exists.error.code : undefined
          const missing =
            exists.data === false &&
            (code === "NoSuchKey" ||
              (code === undefined && exists.error.status === 404))
          if (!missing) throw catalogUnavailable()
        } else if (exists.data) {
          existingSources.push(path)
        }
      }
      if (existingSources.length) {
        const removedSources = await staging.remove(existingSources)
        if (removedSources.error) throw catalogUnavailable()
        removedStagingCount = existingSources.length
      }
    }

    const receipts = await service
      .from("catalog_verified_uploads")
      .delete()
      .in("path", paths)
    if (receipts.error) throw catalogUnavailable()
    const removed = await service.storage.from(catalogMediaBucket).remove(paths)
    if (removed.error) throw catalogUnavailable()
    removedCount += paths.length + removedStagingCount
    if (paths.length < 100) break
  }

  return { service, removedCount }
}

export async function cleanupCatalogAfterExerciseDelete() {
  try {
    const { removedCount } = await cleanupUnreferencedCatalogMedia()
    return { removed: removedCount, pending: false }
  } catch (error) {
    catalogUnavailableAt("delete_media_cleanup", error)
    return { removed: 0, pending: true }
  }
}

export async function cleanupCatalog(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get("authorization") !== "Bearer " + secret)
    throw new CatalogError("Acesso negado.", "forbidden")
  const { service, removedCount } = await cleanupUnreferencedCatalogMedia()
  const stagingCandidates = await service.rpc(
    "catalog_staging_cleanup_candidates"
  )
  if (stagingCandidates.error) throw catalogUnavailable()
  const stagingPaths = (stagingCandidates.data as { path: string }[]).map(
    (row) => row.path
  )
  if (stagingPaths.length) {
    const removed = await service.storage
      .from(catalogMediaStagingBucket)
      .remove(stagingPaths)
    if (removed.error) throw catalogUnavailable()
  }
  return { removed: removedCount + stagingPaths.length }
}
