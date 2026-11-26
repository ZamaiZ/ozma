"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import type {
  CatalogEntity,
  CatalogSort,
} from "@/features/catalog/application/contracts/catalog-read"
import type { CatalogPanelRequest } from "../types/catalog-panel-request"

type Navigation = {
  entity: CatalogEntity
  search: string
  active: boolean
  page: number
  pageSize: number
  sort: CatalogSort
  direction: "asc" | "desc"
  grid: boolean
  request: CatalogPanelRequest | null
  panelTab: "detail" | "history"
}
const defaults: Navigation = {
  entity: "exercise",
  search: "",
  active: true,
  page: 1,
  pageSize: 20,
  sort: "name",
  direction: "asc",
  grid: false,
  request: null,
  panelTab: "detail",
}
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function readLocation(): Navigation {
  const p = new URLSearchParams(window.location.search)
  const entity = p.get("tipo") === "group" ? "group" : "exercise"
  const recordEntity = p.get("registro")
  const mode = p.get("painel")
  const id = p.get("id") ?? ""
  const groupId = p.get("grupo") ?? ""
  let request: CatalogPanelRequest | null = null
  if (
    (recordEntity === "group" || recordEntity === "exercise") &&
    mode === "create"
  )
    request = {
      mode,
      entity: recordEntity,
      ...(uuid.test(groupId) ? { groupId } : {}),
    }
  else if (
    (recordEntity === "group" || recordEntity === "exercise") &&
    (mode === "detail" || mode === "edit") &&
    uuid.test(id)
  )
    request = { mode, entity: recordEntity, id }
  const sort = p.get("ordem")
  const page = Number(p.get("pagina"))
  const pageSize = Number(p.get("porPagina"))
  return {
    entity,
    search: (p.get("busca") ?? "").slice(0, 255),
    active: p.get("status") !== "inactive",
    page:
      Number.isSafeInteger(page) && page > 0 && page <= 2147483647 ? page : 1,
    pageSize: [20, 50, 100, 200].includes(pageSize) ? pageSize : 20,
    sort:
      sort === "muscleGroupName" ||
      sort === "exerciseCount" ||
      sort === "isActive"
        ? sort
        : "name",
    direction: p.get("direcao") === "desc" ? "desc" : "asc",
    grid: p.get("visualizacao") === "grid",
    request,
    panelTab: p.get("aba") === "history" ? "history" : "detail",
  }
}

function writeLocation(state: Navigation, replace = false) {
  const url = new URL(window.location.href)
  const p = url.searchParams
  const values: Record<string, string | null> = {
    tipo: state.entity === "group" ? "group" : null,
    busca: state.search || null,
    status: state.active ? null : "inactive",
    pagina: state.page === 1 ? null : String(state.page),
    porPagina: state.pageSize === 20 ? null : String(state.pageSize),
    ordem: state.sort === "name" ? null : state.sort,
    direcao: state.direction === "asc" ? null : "desc",
    visualizacao: state.grid ? "grid" : null,
    painel: state.request?.mode ?? null,
    registro: state.request?.entity ?? null,
    id:
      state.request && state.request.mode !== "create"
        ? state.request.id
        : null,
    grupo:
      state.request?.mode === "create" ? (state.request.groupId ?? null) : null,
    aba:
      state.request?.mode === "detail" && state.panelTab === "history"
        ? "history"
        : null,
  }
  Object.entries(values).forEach(([key, value]) =>
    value === null ? p.delete(key) : p.set(key, value)
  )
  window.history[replace ? "replaceState" : "pushState"](null, "", url)
}

export function useCatalogNavigation() {
  const [state, setState] = useState(defaults)
  const [ready, setReady] = useState(false)
  const current = useRef(defaults)
  const guard = useRef<"dirty" | "busy" | null>(null)
  useEffect(() => {
    current.current = readLocation()
    setState(current.current)
    setReady(true)
    const onPop = () => {
      if (
        guard.current === "busy" ||
        (guard.current === "dirty" &&
          !window.confirm("Descartar as alterações não salvas?"))
      ) {
        writeLocation(current.current)
        return
      }
      guard.current = null
      current.current = readLocation()
      setState(current.current)
    }
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (guard.current) {
        event.preventDefault()
        event.returnValue = ""
      }
    }
    window.addEventListener("popstate", onPop)
    window.addEventListener("beforeunload", beforeUnload)
    return () => {
      window.removeEventListener("popstate", onPop)
      window.removeEventListener("beforeunload", beforeUnload)
    }
  }, [])
  const update = useCallback(
    (changes: Partial<Navigation>, replace = false) => {
      current.current = { ...current.current, ...changes }
      writeLocation(current.current, replace)
      setState(current.current)
    },
    []
  )
  const setGuard = useCallback((value: "dirty" | "busy" | null) => {
    guard.current = value
  }, [])
  return { state, ready, update, setGuard }
}
