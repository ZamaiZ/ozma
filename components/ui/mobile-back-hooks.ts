"use client"

import * as React from "react"
import {
  BackManagerContext,
  dispatchEscape,
  useIsomorphicLayoutEffect,
} from "./mobile-back-manager"

export function useBackDismissLayer(
  open: boolean,
  dismiss: () => void = dispatchEscape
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

export function useBackDismissableRoot<
  Details extends { isCanceled: boolean } = { isCanceled: boolean },
>(
  openProp: boolean | undefined,
  defaultOpen: boolean | undefined,
  onOpenChangeProp: ((open: boolean, details: Details) => void) | undefined,
  manageBack = true
) {
  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(
    defaultOpen ?? false
  )
  const isControlled = openProp !== undefined
  const open = openProp ?? uncontrolledOpen

  const onOpenChange = React.useCallback(
    (nextOpen: boolean, details: Details) => {
      onOpenChangeProp?.(nextOpen, details)
      if (!isControlled && !details.isCanceled) setUncontrolledOpen(nextOpen)
    },
    [isControlled, onOpenChangeProp]
  )

  useBackDismissLayer(manageBack && open)
  return { onOpenChange }
}
