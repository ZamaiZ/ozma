"use client"

import * as React from "react"
import { usePathname, useSearchParams } from "next/navigation"
import { useIsMobile } from "@/hooks/use-mobile"

const useIsomorphicLayoutEffect = typeof window === "undefined"
  ? React.useEffect
  : React.useLayoutEffect

const HISTORY_STATE_KEY = "__ozmaMobileOverlayBack"
const HISTORY_ENTRY_KEY = "__ozmaMobileHistoryEntry"
const ESCAPE_KEY = "Escape"

type BackLayer = {
  id: string
  dismiss: () => void
}

type HistoryMarker = {
  token: string
  href: string
  ownerEntryId: string
}

type CloseWatcherLike = {
  addEventListener: (type: "cancel", listener: (event: Event) => void) => void
  destroy: () => void
}

type WindowWithCloseWatcher = Window & {
  CloseWatcher?: new () => CloseWatcherLike
}

type BackManager = {
  register: (id: string, dismiss: () => void) => () => void
}

const BackManagerContext = React.createContext<BackManager | null>(null)

function readHistoryMarker(state: unknown): HistoryMarker | null {
  if (!state || typeof state !== "object") return null
  const marker = (state as Record<string, unknown>)[HISTORY_STATE_KEY]
  if (!marker || typeof marker !== "object") return null

  const { token, href, ownerEntryId } = marker as Partial<HistoryMarker>
  return typeof token === "string" && typeof href === "string" && typeof ownerEntryId === "string"
    ? { token, href, ownerEntryId }
    : null
}

function readHistoryEntryId(state: unknown) {
  if (!state || typeof state !== "object") return null
  const entryId = (state as Record<string, unknown>)[HISTORY_ENTRY_KEY]
  return typeof entryId === "string" ? entryId : null
}

function readCurrentRouteState() {
  const url = new URL(window.location.href)
  const search = new URLSearchParams(url.search).toString()
  return `${url.pathname}${search ? `?${search}` : ""}${url.hash}`
}

function preserveHistoryStateWithMarker(marker: HistoryMarker) {
  const currentState = window.history.state
  const state = currentState && typeof currentState === "object" && !Array.isArray(currentState)
    ? { ...currentState }
    : currentState == null
      ? {}
      : { __ozmaPreviousHistoryState: currentState }

  return { ...state, [HISTORY_STATE_KEY]: marker }
}

function dispatchEscape() {
  if (typeof document === "undefined") return

  const target = document.activeElement ?? document.body
  target.dispatchEvent(new KeyboardEvent("keydown", {
    key: ESCAPE_KEY,
    code: ESCAPE_KEY,
    bubbles: true,
    cancelable: true,
  }))
}

function stopPopState(event: PopStateEvent) {
  event.stopImmediatePropagation()
}

export function MobileBackProvider({ children }: { children: React.ReactNode }) {
  const isMobile = useIsMobile()
  const isMobileViewport = isMobile || (typeof window !== "undefined" && window.innerWidth < 768)
  const layersRef = React.useRef<BackLayer[]>([])
  const [layersVersion, setLayersVersion] = React.useState(0)
  const [watcherVersion, setWatcherVersion] = React.useState(0)
  const [routeVersion, setRouteVersion] = React.useState(0)
  const closeWatcherRef = React.useRef<CloseWatcherLike | null>(null)
  const fallbackTokenRef = React.useRef<string | null>(null)
  const pendingCleanupRef = React.useRef(false)
  const tokenCounterRef = React.useRef(0)
  const historyEntryIdRef = React.useRef<string | null>(null)
  const routeStateRef = React.useRef<string | null>(null)
  const pendingTraversalRouteRef = React.useRef<string | null>(null)

  const ensureHistoryEntryId = React.useCallback((force = false) => {
    const currentState = window.history.state
    const existingId = readHistoryEntryId(currentState)
    if (existingId && !force) return existingId

    tokenCounterRef.current += 1
    const entryId = `${Date.now().toString(36)}-entry-${tokenCounterRef.current.toString(36)}`
    const state = currentState && typeof currentState === "object" && !Array.isArray(currentState)
      ? { ...currentState }
      : currentState == null
        ? {}
        : { __ozmaPreviousHistoryState: currentState }
    // Stable entry IDs let stale sentinels be skipped without consuming Forward.
    window.history.replaceState({ ...state, [HISTORY_ENTRY_KEY]: entryId }, "")
    return entryId
  }, [])

  const register = React.useCallback((id: string, dismiss: () => void) => {
    layersRef.current = layersRef.current.filter((layer) => layer.id !== id)
    layersRef.current.push({ id, dismiss })
    setLayersVersion((version) => version + 1)

    return () => {
      const nextLayers = layersRef.current.filter((layer) => layer.id !== id)
      if (nextLayers.length === layersRef.current.length) return
      layersRef.current = nextLayers
      setLayersVersion((version) => version + 1)
    }
  }, [])

  const manager = React.useMemo(() => ({ register }), [register])

  const handleRouteStateChange = React.useCallback((routeState: string) => {
    const routeChanged = routeStateRef.current !== null && routeStateRef.current !== routeState
    const isHistoryTraversal = pendingTraversalRouteRef.current === routeState
    routeStateRef.current = routeState
    if (isHistoryTraversal || pendingTraversalRouteRef.current !== null) {
      pendingTraversalRouteRef.current = null
    }
    historyEntryIdRef.current = isMobileViewport
      ? ensureHistoryEntryId(routeChanged && !isHistoryTraversal)
      : readHistoryEntryId(window.history.state)
    setRouteVersion((version) => version + 1)
  }, [ensureHistoryEntryId, isMobileViewport])

  const pushFallbackEntry = React.useCallback(() => {
    const ownerEntryId = ensureHistoryEntryId()
    const currentMarker = readHistoryMarker(window.history.state)
    if (currentMarker && currentMarker.token === fallbackTokenRef.current) {
      if (currentMarker.href === window.location.href) return

      const currentState = window.history.state as Record<string, unknown>
      const nextState = { ...currentState }
      delete nextState[HISTORY_STATE_KEY]
      window.history.replaceState(nextState, "", window.location.href)
      fallbackTokenRef.current = null
    }

    tokenCounterRef.current += 1
    const marker = {
      token: `${Date.now().toString(36)}-${tokenCounterRef.current.toString(36)}`,
      href: window.location.href,
      ownerEntryId,
    }
    // A same-URL entry lets Back dismiss an overlay without changing the route.
    window.history.pushState(
      preserveHistoryStateWithMarker(marker),
      "",
      window.location.href,
    )
    fallbackTokenRef.current = marker.token
  }, [ensureHistoryEntryId])

  const removeFallbackEntry = React.useCallback(() => {
    if (pendingCleanupRef.current) return
    const marker = readHistoryMarker(window.history.state)
    if (!marker || marker.token !== fallbackTokenRef.current) {
      fallbackTokenRef.current = null
      return
    }

    pendingCleanupRef.current = true
    window.history.back()
  }, [])

  const clearFallbackMarkerFromCurrentEntry = React.useCallback(() => {
    const marker = readHistoryMarker(window.history.state)
    if (!marker) {
      fallbackTokenRef.current = null
      return
    }

    const currentState = window.history.state as Record<string, unknown>
    const nextState = { ...currentState }
    delete nextState[HISTORY_STATE_KEY]
    window.history.replaceState(nextState, "")
    fallbackTokenRef.current = null
  }, [])

  const skipStaleFallbackEntry = React.useCallback(() => {
    fallbackTokenRef.current = null
    window.history.back()
  }, [])

  useIsomorphicLayoutEffect(() => {
    function handlePopState(event: PopStateEvent) {
      const marker = readHistoryMarker(event.state)
      const previousEntryId = historyEntryIdRef.current
      historyEntryIdRef.current = readHistoryEntryId(event.state)

      if (pendingCleanupRef.current) {
        pendingCleanupRef.current = false
        fallbackTokenRef.current = null
        stopPopState(event)
        if (isMobileViewport && layersRef.current.length > 0) pushFallbackEntry()
        return
      }

      const layers = layersRef.current
      if (isMobileViewport && layers.length > 0) {
        stopPopState(event)
        fallbackTokenRef.current = null
        layers[layers.length - 1]?.dismiss()

        window.requestAnimationFrame(() => {
          window.requestAnimationFrame(() => {
            if (layersRef.current.length > 0) {
              pushFallbackEntry()
              return
            }

            const currentMarker = readHistoryMarker(window.history.state)
            if (currentMarker) {
              if (previousEntryId === currentMarker.ownerEntryId) window.history.forward()
              else skipStaleFallbackEntry()
            }
          })
        })
        return
      }

      if (marker) {
        stopPopState(event)
        if (previousEntryId === marker.ownerEntryId) {
          window.history.forward()
        } else {
          skipStaleFallbackEntry()
        }
        return
      }

      historyEntryIdRef.current = readHistoryEntryId(event.state) ?? ensureHistoryEntryId()
      pendingTraversalRouteRef.current = readCurrentRouteState()
      fallbackTokenRef.current = null
    }

    // Capture before Next.js so only overlay-owned Back traversals are consumed.
    window.addEventListener("popstate", handlePopState, true)
    return () => window.removeEventListener("popstate", handlePopState, true)
  }, [ensureHistoryEntryId, isMobileViewport, pushFallbackEntry, skipStaleFallbackEntry])

  useIsomorphicLayoutEffect(() => {
    const layers = layersRef.current
    if (!isMobileViewport || layers.length === 0) {
      if (closeWatcherRef.current) {
        closeWatcherRef.current.destroy()
        closeWatcherRef.current = null
      }
      const marker = readHistoryMarker(window.history.state)
      if (marker && marker.href === window.location.href) {
        if (fallbackTokenRef.current === marker.token) removeFallbackEntry()
        else if (!pendingCleanupRef.current) {
          pendingCleanupRef.current = true
          window.history.back()
        }
      } else if (marker && marker.href !== window.location.href) {
        clearFallbackMarkerFromCurrentEntry()
      } else if (fallbackTokenRef.current) {
        removeFallbackEntry()
      }
      return
    }

    pushFallbackEntry()

    // Recreate this watcher after stack changes so it stays above Base UI's Drawer watcher.
    if (closeWatcherRef.current) {
      closeWatcherRef.current.destroy()
      closeWatcherRef.current = null
    }

    const CloseWatcher = (window as WindowWithCloseWatcher).CloseWatcher
    if (CloseWatcher) {
      try {
        const watcher = new CloseWatcher()
        const handleCancel = (event: Event) => {
          event.preventDefault()
          layersRef.current[layersRef.current.length - 1]?.dismiss()
          setWatcherVersion((version) => version + 1)
        }

        watcher.addEventListener("cancel", handleCancel)
        closeWatcherRef.current = watcher
        return () => {
          watcher.destroy()
          if (closeWatcherRef.current === watcher) closeWatcherRef.current = null
        }
      } catch {
        pushFallbackEntry()
        return
      }
    }

  }, [
    isMobileViewport,
    layersVersion,
    watcherVersion,
    routeVersion,
    pushFallbackEntry,
    ensureHistoryEntryId,
    removeFallbackEntry,
    clearFallbackMarkerFromCurrentEntry,
  ])

  return (
    <BackManagerContext.Provider value={manager}>
      <React.Suspense fallback={null}>
        <MobileBackRouteObserver onRouteStateChange={handleRouteStateChange} />
      </React.Suspense>
      {children}
    </BackManagerContext.Provider>
  )
}

export function useBackDismissLayer(
  open: boolean,
  dismiss: () => void = dispatchEscape,
) {
  const manager = React.useContext(BackManagerContext)
  const id = React.useId()
  const dismissRef = React.useRef(dismiss)
  dismissRef.current = dismiss

  useIsomorphicLayoutEffect(() => {
    if (!open || !manager) return
    return manager.register(id, () => dismissRef.current())
  }, [id, manager, open])
}

export function useBackDismissableRoot<Details extends { isCanceled: boolean } = { isCanceled: boolean }>(
  openProp: boolean | undefined,
  defaultOpen: boolean | undefined,
  onOpenChangeProp: ((open: boolean, details: Details) => void) | undefined,
  manageBack = true,
) {
  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(defaultOpen ?? false)
  const isControlled = openProp !== undefined
  const open = openProp ?? uncontrolledOpen

  const onOpenChange = React.useCallback((nextOpen: boolean, details: Details) => {
    onOpenChangeProp?.(nextOpen, details)
    if (!isControlled && !details.isCanceled) setUncontrolledOpen(nextOpen)
  }, [isControlled, onOpenChangeProp])

  useBackDismissLayer(manageBack && open)
  return { onOpenChange }
}

function MobileBackRouteObserver({
  onRouteStateChange,
}: {
  onRouteStateChange: (routeState: string) => void
}) {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const search = searchParams?.toString() ?? ""

  useIsomorphicLayoutEffect(() => {
    const reportRouteState = () => onRouteStateChange(readCurrentRouteState())
    reportRouteState()

    window.addEventListener("hashchange", reportRouteState)
    return () => window.removeEventListener("hashchange", reportRouteState)
  }, [onRouteStateChange, pathname, search])

  return null
}
