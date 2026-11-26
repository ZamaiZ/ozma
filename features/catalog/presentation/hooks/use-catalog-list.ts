"use client"

import {
  createContext,
  useContext,
  useEffect,
  useReducer,
  useRef,
  useState,
} from "react"
import type {
  CatalogPage,
  CatalogQuery,
  CatalogRecord,
} from "@/features/catalog/application/contracts/catalog-read"
import { useCatalogService } from "../context/catalog-service-context"

type CacheEntry = {
  pages: CatalogPage[]
  version: number
  pending: Promise<void> | null
  error: string | null
  failedAppend: boolean
}
export const ListCache = createContext<Map<string, CacheEntry> | null>(null)

export function useCatalogList(
  query: CatalogQuery,
  version: number,
  enabled = true
) {
  const catalog = useCatalogService()
  const cache = useContext(ListCache)!
  const key = JSON.stringify(query)
  const [, render] = useReducer((v) => v + 1, 0)
  const [attempt, setAttempt] = useState(0)
  const mounted = useRef(false)
  let entry = cache.get(key)
  if (!entry) {
    entry = {
      pages: [],
      version: -1,
      pending: null,
      error: null,
      failedAppend: false,
    }
    cache.set(key, entry)
  }
  const current = entry
  async function load(append: boolean) {
    if (current.pending) return current.pending
    const request = JSON.parse(key) as CatalogQuery
    const first = request.page ?? 1
    const start = append ? first + current.pages.length : first
    const count = append ? 1 : Math.max(current.pages.length, 1)
    current.error = null
    current.pending = (async () => {
      try {
        const pages: CatalogPage[] = []
        for (let p = start; p < start + count; p++) {
          const result = await catalog.listCatalog({ ...request, page: p })
          pages.push(result)
          if (!result.hasMore) break
        }
        current.pages = append ? [...current.pages, ...pages] : pages
        current.version = version
      } catch (error) {
        current.error =
          error instanceof Error
            ? error.message
            : "Não foi possível carregar o catálogo."
        current.failedAppend = append
      } finally {
        current.pending = null
        if (mounted.current) render()
      }
    })()
    render()
    return current.pending
  }
  useEffect(() => {
    mounted.current = true
    let canceled = false
    async function refresh() {
      if (!enabled) return
      if (current.pending) await current.pending
      if (canceled) return
      if (current.version !== version || current.error)
        await load(
          Boolean(
            current.error && current.failedAppend && current.version === version
          )
        )
      if (!canceled) render()
    }
    void refresh()
    return () => {
      canceled = true
      mounted.current = false
    }
    // The serialized key includes every request parameter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catalog, key, version, enabled, attempt])
  const unique = new Map<string, CatalogRecord>()
  current.pages.forEach((page) =>
    page.rows.forEach((record) => unique.set(record.id, record))
  )
  return {
    rows: [...unique.values()],
    total: current.pages[0]?.total ?? 0,
    loaded: current.pages.length > 0,
    busy: Boolean(current.pending),
    error: current.error,
    hasMore: current.pages.at(-1)?.hasMore ?? false,
    more: () => {
      if (enabled && !current.error && !current.pending) void load(true)
    },
    retry: () => setAttempt((value) => value + 1),
  }
}
