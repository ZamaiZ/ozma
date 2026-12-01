import "server-only"

import { CatalogError } from "@/features/catalog/application/errors"
import {
  catalogMediaBucket,
  catalogMediaStagingBucket,
} from "@/features/catalog/config/storage"
import {
  catalogRequest,
  catalogUnavailableAt,
} from "../supabase/catalog-admin"
import { catalogStorageService } from "./catalog-storage-client"

async function cleanupUnreferencedCatalogMedia(
  context: {
    route: string
    operation: string
    action?: string
    entity?: string
    operationId?: string
  }
) {
  const service = catalogStorageService(context)
  let removedCount = 0
  for (let batch = 0; batch < 100; batch += 1) {
    const candidateRows = await catalogRequest(
      "rpc.catalog_cleanup_candidates",
      () => service.rpc("catalog_cleanup_candidates"),
      {
        ...context,
        rpc: "catalog_cleanup_candidates",
      }
    )
    const paths = (candidateRows as { path: string }[]).map(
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
        const startedAt = Date.now()
        let exists: Awaited<ReturnType<typeof staging.exists>>
        try {
          exists = await staging.exists(path)
        } catch (error) {
          throw catalogUnavailableAt("storage.staging.exists.throw", error, {
            ...context,
            durationMs: Date.now() - startedAt,
          })
        }
        if (exists.error) {
          const code = "code" in exists.error ? exists.error.code : undefined
          const missing =
            exists.data === false &&
            (code === "NoSuchKey" ||
              (code === undefined && exists.error.status === 404))
          if (!missing)
            throw catalogUnavailableAt("storage.staging.exists", exists.error, {
              ...context,
              durationMs: Date.now() - startedAt,
            })
        } else if (exists.data) {
          existingSources.push(path)
        }
      }
      if (existingSources.length) {
        await catalogRequest(
          "storage.staging.remove",
          () => staging.remove(existingSources),
          context
        )
        removedStagingCount = existingSources.length
      }
    }

    await catalogRequest(
      "postgrest.catalog_verified_uploads.delete",
      () => service
        .from("catalog_verified_uploads")
        .delete()
        .in("path", paths),
      context
    )
    await catalogRequest(
      "storage.catalog_media.remove",
      () => service.storage.from(catalogMediaBucket).remove(paths),
      context
    )
    removedCount += paths.length + removedStagingCount
    if (paths.length < 100) break
  }

  return { service, removedCount }
}

export async function cleanupCatalogAfterExerciseDelete(operationId?: string) {
  try {
    const { removedCount } = await cleanupUnreferencedCatalogMedia({
      route: "/api/catalog",
      operation: "delete_exercise_cleanup",
      action: "delete",
      entity: "media",
      operationId,
    })
    return { removed: removedCount, pending: false }
  } catch (error) {
    if (!(error instanceof CatalogError && error.diagnosticId))
      catalogUnavailableAt("delete_media_cleanup", error, {
        route: "/api/catalog",
        operation: "delete_exercise_cleanup",
        action: "delete",
        entity: "media",
        operationId,
      })
    return { removed: 0, pending: true }
  }
}

export async function cleanupCatalog(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get("authorization") !== "Bearer " + secret)
    throw new CatalogError("Acesso negado.", "forbidden")
  const { service, removedCount } = await cleanupUnreferencedCatalogMedia({
    route: "/api/catalog/cleanup",
    operation: "cleanup_catalog_media",
    action: "cleanup",
    entity: "media",
  })
  const stagingCandidates = await catalogRequest(
    "rpc.catalog_staging_cleanup_candidates",
    () => service.rpc("catalog_staging_cleanup_candidates"),
    {
      route: "/api/catalog/cleanup",
      operation: "cleanup_catalog_media",
      action: "cleanup",
      entity: "media",
      rpc: "catalog_staging_cleanup_candidates",
    }
  )
  const stagingPaths = (stagingCandidates as { path: string }[]).map(
    (row) => row.path
  )
  if (stagingPaths.length) {
    await catalogRequest(
      "storage.staging.remove",
      () => service.storage
        .from(catalogMediaStagingBucket)
        .remove(stagingPaths),
      {
        route: "/api/catalog/cleanup",
        operation: "cleanup_catalog_media",
        action: "cleanup",
        entity: "media",
      }
    )
  }
  return { removed: removedCount + stagingPaths.length }
}
