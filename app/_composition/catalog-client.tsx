"use client"

import type { ReactNode } from "react"
import { createCatalogClient } from "@/features/catalog/application/use-cases/catalog-client-service"
import * as catalogApi from "@/features/catalog/infrastructure/http/catalog-client"
import { saveCatalog } from "@/features/catalog/infrastructure/http/catalog-upload-client"
import { CatalogServiceProvider } from "@/features/catalog/presentation/context/catalog-service-context"

const catalogClient = createCatalogClient({ ...catalogApi, saveCatalog })

export function CatalogClientComposition({
  children,
}: {
  children: ReactNode
}) {
  return (
    <CatalogServiceProvider service={catalogClient}>
      {children}
    </CatalogServiceProvider>
  )
}
