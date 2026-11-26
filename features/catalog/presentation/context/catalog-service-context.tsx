"use client"

import { createContext, useContext, type ReactNode } from "react"
import type { CatalogClient } from "../../application/use-cases/catalog-client-service"

const CatalogServiceContext = createContext<CatalogClient | null>(null)

export function CatalogServiceProvider({
  service,
  children,
}: {
  service: CatalogClient
  children: ReactNode
}) {
  return (
    <CatalogServiceContext.Provider value={service}>
      {children}
    </CatalogServiceContext.Provider>
  )
}

export function useCatalogService() {
  const service = useContext(CatalogServiceContext)
  if (!service) {
    throw new Error("CatalogServiceProvider is required for catalog screens.")
  }
  return service
}
