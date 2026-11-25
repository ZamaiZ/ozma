"use client"

import * as React from "react"
import { Dialog as SheetPrimitive } from "@base-ui/react/dialog"
import { Drawer as DrawerPrimitive } from "@base-ui/react/drawer"
import { cn } from "cn"
import { useBackDismissableRoot } from "@/components/ui/mobile-back"
import { overlayBackdropMotion } from "@/components/ui/overlay-motion"

import { Button } from "@/components/ui/button"
import { XIcon } from "@/components/ui/icons"
import { useIsMobile } from "@/hooks/use-mobile"
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerPortal,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer"

type SheetSide = "top" | "right" | "bottom" | "left"
type SheetChangeEventDetails =
  | SheetPrimitive.Root.ChangeEventDetails
  | DrawerPrimitive.Root.ChangeEventDetails

type SheetProps = Omit<SheetPrimitive.Root.Props, "onOpenChange"> & {
  onOpenChange?: (open: boolean, details: SheetChangeEventDetails) => void
  mobileSide?: SheetSide
  manageBack?: boolean
}

type SheetContextValue = {
  isMobile: boolean
  mobileSide: SheetSide
  setContentMobileSide: (side: SheetSide | undefined) => void
}

const SheetContext = React.createContext<SheetContextValue>({
  isMobile: false,
  mobileSide: "bottom",
  setContentMobileSide: () => {},
})

function useSheetContext() {
  return React.useContext(SheetContext)
}

function Sheet({ mobileSide: rootMobileSide, ...rootProps }: SheetProps) {
  const isMobile = useIsMobile()
  const [contentMobileSide, setContentMobileSide] = React.useState<
    SheetSide | undefined
  >()
  const mobileSide = rootMobileSide ?? contentMobileSide ?? "bottom"
  const contextValue = React.useMemo(
    () => ({ isMobile, mobileSide, setContentMobileSide }),
    [isMobile, mobileSide, setContentMobileSide]
  )

  return (
    <SheetContext.Provider value={contextValue}>
      {isMobile ? (
        <MobileSheetRoot {...rootProps} mobileSide={mobileSide} />
      ) : (
        <DesktopSheetRoot {...rootProps} />
      )}
    </SheetContext.Provider>
  )
}

function DesktopSheetRoot({
  open,
  defaultOpen,
  onOpenChange,
  manageBack = true,
  ...props
}: SheetProps) {
  const backDismiss = useBackDismissableRoot<SheetChangeEventDetails>(
    open,
    defaultOpen,
    onOpenChange,
    manageBack
  )

  return (
    <SheetPrimitive.Root
      data-slot="sheet"
      {...props}
      open={open}
      defaultOpen={defaultOpen}
      {...backDismiss}
    />
  )
}

function MobileSheetRoot({
  open,
  defaultOpen,
  onOpenChange,
  mobileSide,
  manageBack = true,
  ...props
}: SheetProps & { mobileSide: SheetSide }) {
  return (
    <Drawer
      data-slot="sheet"
      swipeDirection={
        mobileSide === "top"
          ? "up"
          : mobileSide === "bottom"
            ? "down"
            : mobileSide
      }
      showSwipeHandle={mobileSide === "top" || mobileSide === "bottom"}
      {...(props as DrawerPrimitive.Root.Props)}
      manageBack={manageBack}
      open={open}
      defaultOpen={defaultOpen}
      onOpenChange={
        onOpenChange as DrawerPrimitive.Root.Props["onOpenChange"]
      }
    />
  )
}

function SheetTrigger({ ...props }: SheetPrimitive.Trigger.Props) {
  const { isMobile } = useSheetContext()

  if (isMobile) {
    return (
      <DrawerTrigger
        data-slot="sheet-trigger"
        {...(props as DrawerPrimitive.Trigger.Props)}
      />
    )
  }

  return <SheetPrimitive.Trigger data-slot="sheet-trigger" {...props} />
}

function SheetClose({ ...props }: SheetPrimitive.Close.Props) {
  const { isMobile } = useSheetContext()

  if (isMobile) {
    return (
      <DrawerClose
        data-slot="sheet-close"
        {...(props as DrawerPrimitive.Close.Props)}
      />
    )
  }

  return <SheetPrimitive.Close data-slot="sheet-close" {...props} />
}

function SheetPortal({ ...props }: SheetPrimitive.Portal.Props) {
  const { isMobile } = useSheetContext()

  if (isMobile) {
    return (
      <DrawerPortal
        data-slot="sheet-portal"
        {...(props as DrawerPrimitive.Portal.Props)}
      />
    )
  }

  return <SheetPrimitive.Portal data-slot="sheet-portal" {...props} />
}

function SheetOverlay({ className, ...props }: SheetPrimitive.Backdrop.Props) {
  return (
    <SheetPrimitive.Backdrop
      data-slot="sheet-overlay"
      className={cn(
        "fixed inset-0 z-50 bg-black/50 supports-backdrop-filter:backdrop-blur-xs",
        overlayBackdropMotion,
        className
      )}
      {...props}
    />
  )
}

function SheetContent({
  className,
  children,
  side = "right",
  mobileSide,
  showHandle = true,
  showCloseButton = true,
  style,
  ...props
}: SheetPrimitive.Popup.Props & {
  side?: SheetSide
  mobileSide?: SheetSide
  showHandle?: boolean
  showCloseButton?: boolean
}) {
  const { isMobile, mobileSide: sheetMobileSide, setContentMobileSide } =
    useSheetContext()
  const resolvedSide = isMobile ? sheetMobileSide : side

  React.useEffect(() => {
    setContentMobileSide(mobileSide)
  }, [mobileSide, setContentMobileSide])
  const mobileBottomStyle = {
    height: "min(90dvh, 52rem)",
    maxHeight: "90dvh",
    width: "100%",
    maxWidth: "none",
    paddingBottom: "max(1rem, env(safe-area-inset-bottom))",
  }
  const staticStyle = typeof style === "function" ? undefined : style
  const showSwipeHandle =
    isMobile &&
    (resolvedSide === "bottom" || resolvedSide === "top") &&
    showHandle
  const isMobileBottom = isMobile && resolvedSide === "bottom"
  const resolvedStyle = isMobileBottom
    ? { ...mobileBottomStyle, ...staticStyle }
    : style
  const drawerStyle: DrawerPrimitive.Popup.Props["style"] =
    typeof style === "function"
      ? (state) => {
          const customStyle = style({
            open: state.open,
            transitionStatus: state.transitionStatus,
            nested: state.nested,
            nestedDialogOpen: false,
          })

          return isMobileBottom
            ? { ...mobileBottomStyle, ...customStyle }
            : customStyle
        }
      : isMobileBottom
        ? { ...mobileBottomStyle, ...staticStyle }
        : staticStyle

  if (isMobile) {
    return (
      <DrawerContent
        data-slot="sheet-content"
        data-side={resolvedSide}
        className={cn(
          "bg-clip-padding shadow-lg [&>[data-slot=drawer-content]]:overflow-y-auto",
          !showSwipeHandle && "[&_[data-slot=drawer-swipe-handle]]:hidden",
          className
        )}
        style={drawerStyle}
        {...(props as DrawerPrimitive.Popup.Props)}
      >
        {children}
        {showCloseButton && (
          <DrawerClose
            data-slot="sheet-close"
            render={
              <Button
                variant="ghost"
                className="absolute top-4 right-4"
                size="icon-sm"
              />
            }
          >
            <XIcon />
            <span className="sr-only">Close</span>
          </DrawerClose>
        )}
      </DrawerContent>
    )
  }

  return (
    <SheetPortal>
      <SheetOverlay />
      <SheetPrimitive.Popup
        data-slot="sheet-content"
        data-side={resolvedSide}
        className={cn(
          "fixed z-50 flex flex-col gap-4 bg-popover bg-clip-padding text-sm text-popover-foreground shadow-lg transition-[opacity,translate] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] data-ending-style:duration-[140ms] motion-reduce:transition-none data-ending-style:opacity-0 data-starting-style:opacity-0 data-[side=bottom]:inset-x-0 data-[side=bottom]:bottom-0 data-[side=bottom]:h-auto data-[side=bottom]:max-h-[90dvh] data-[side=bottom]:w-full data-[side=bottom]:overflow-y-auto data-[side=bottom]:overscroll-contain data-[side=bottom]:rounded-t-2xl data-[side=bottom]:border-t data-[side=bottom]:data-ending-style:translate-y-[2.5rem] data-[side=bottom]:data-starting-style:translate-y-[2.5rem] data-[side=left]:inset-y-0 data-[side=left]:left-0 data-[side=left]:h-full data-[side=left]:w-3/4 data-[side=left]:border-r data-[side=left]:data-ending-style:translate-x-[-2.5rem] data-[side=left]:data-starting-style:translate-x-[-2.5rem] data-[side=right]:inset-y-0 data-[side=right]:right-0 data-[side=right]:h-full data-[side=right]:w-3/4 data-[side=right]:border-l data-[side=right]:data-ending-style:translate-x-[2.5rem] data-[side=right]:data-starting-style:translate-x-[2.5rem] data-[side=top]:inset-x-0 data-[side=top]:top-0 data-[side=top]:h-auto data-[side=top]:border-b data-[side=top]:data-ending-style:translate-y-[-2.5rem] data-[side=top]:data-starting-style:translate-y-[-2.5rem] data-[side=left]:sm:max-w-sm data-[side=right]:sm:max-w-sm",
          className
        )}
        style={resolvedStyle}
        {...props}
      >
        {children}
        {showCloseButton && (
          <SheetPrimitive.Close
            data-slot="sheet-close"
            render={
              <Button
                variant="ghost"
                className="absolute top-4 right-4"
                size="icon-sm"
              />
            }
          >
            <XIcon />
            <span className="sr-only">Close</span>
          </SheetPrimitive.Close>
        )}
      </SheetPrimitive.Popup>
    </SheetPortal>
  )
}

function SheetHeader({ className, ...props }: React.ComponentProps<"div">) {
  const { isMobile } = useSheetContext()

  if (isMobile) {
    return <DrawerHeader className={className} {...props} />
  }

  return (
    <div
      data-slot="sheet-header"
      className={cn("flex flex-col gap-1.5 p-4", className)}
      {...props}
    />
  )
}

function SheetFooter({ className, ...props }: React.ComponentProps<"div">) {
  const { isMobile } = useSheetContext()

  if (isMobile) {
    return <DrawerFooter className={className} {...props} />
  }

  return (
    <div
      data-slot="sheet-footer"
      className={cn("mt-auto flex flex-col gap-2 p-4", className)}
      {...props}
    />
  )
}

function SheetTitle({ className, ...props }: SheetPrimitive.Title.Props) {
  const { isMobile } = useSheetContext()

  if (isMobile) {
    return (
      <DrawerTitle
        className={className}
        {...(props as DrawerPrimitive.Title.Props)}
      />
    )
  }

  return (
    <SheetPrimitive.Title
      data-slot="sheet-title"
      className={cn("font-heading font-medium text-foreground", className)}
      {...props}
    />
  )
}

function SheetDescription({
  className,
  ...props
}: SheetPrimitive.Description.Props) {
  const { isMobile } = useSheetContext()

  if (isMobile) {
    return (
      <DrawerDescription
        className={className}
        {...(props as DrawerPrimitive.Description.Props)}
      />
    )
  }

  return (
    <SheetPrimitive.Description
      data-slot="sheet-description"
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  )
}

export {
  Sheet,
  SheetTrigger,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetFooter,
  SheetTitle,
  SheetDescription,
}
