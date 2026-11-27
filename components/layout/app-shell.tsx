"use client"

import { useEffect, useState, type ReactNode } from "react"
import Link, { useLinkStatus } from "next/link"
import { usePathname } from "next/navigation"
import { LuDumbbell, LuHouse, LuMenu, LuUserRound } from "react-icons/lu"
import { FaDumbbell } from "react-icons/fa6"
import { OzmaLogo } from "@/components/brand"
import { ThemeSelector } from "@/components/theme/theme-selector"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Spinner } from "@/components/ui/spinner"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet"
import {
  Sidebar,
  SidebarProvider,
  SidebarHeader,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarInset,
  useSidebar,
} from "@/components/ui/sidebar"
import { useIsMobile } from "@/hooks/use-mobile"
import styles from "./app-shell.module.css"

type ShellProps = {
  children: ReactNode
  admin: boolean
  displayName: string
  defaultOpen: boolean
  accountActions: ReactNode
}

function NavigationPending() {
  const { pending } = useLinkStatus()
  return (
    <span
      className={`${styles.pending} group-data-[collapsible=icon]:hidden`}
      data-link-pending={pending || undefined}
      aria-hidden="true"
    >
      {pending && <Spinner className="motion-reduce:animate-none" />}
    </span>
  )
}

function RestoreSidebarState() {
  const { setOpen } = useSidebar()

  useEffect(() => {
    const value = document.cookie
      .split("; ")
      .find((cookie) => cookie.startsWith("sidebar_state="))
      ?.slice("sidebar_state=".length)
    if (value === "true" || value === "false") setOpen(value === "true")
    // Read the latest cookie once on mount, including after a prefetched navigation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return null
}

function SidebarBrand() {
  const { isMobile, state } = useSidebar()
  const isCollapsed = !isMobile && state === "collapsed"

  return (
    <Link
      href="/"
      aria-label="Ozma — início"
      className={`flex min-h-10 items-center transition-opacity duration-150 hover:opacity-90 ${isCollapsed ? "justify-center" : "px-2"}`}
    >
      {isCollapsed ? (
        <OzmaLogo variant="brandmark" theme="auto" size={30} />
      ) : (
        <OzmaLogo variant="horizontal" theme="auto" size={112} />
      )}
    </Link>
  )
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return "?"
  return `${parts[0][0]}${parts.length > 1 ? parts[parts.length - 1][0] : ""}`.toLocaleUpperCase(
    "pt-BR"
  )
}

function ShellContent({
  children,
  admin,
  displayName,
  accountActions,
}: ShellProps) {
  const isMobile = useIsMobile()
  const pathname = usePathname()
  const [panel, setPanel] = useState<"navigation" | "account" | null>(null)
  const [accountOpen, setAccountOpen] = useState(false)
  const primaryItems = [
    { href: "/", label: "Início", icon: <LuHouse aria-hidden="true" /> },
    { href: "/training", label: "Treinar", icon: <FaDumbbell aria-hidden="true" /> },
    { href: "/workouts", label: "Planos", icon: <LuDumbbell aria-hidden="true" /> },
  ]
  const adminItems = admin
    ? [{ href: "/admin/exercises", label: "Exercícios", icon: <LuDumbbell aria-hidden="true" /> }]
    : []
  const navigationGroups = [
    { label: null, items: primaryItems },
    ...(adminItems.length
      ? [{ label: "Administração", items: adminItems }]
      : []),
  ]
  const accountContent = (
    <div className={styles.account}>
      <div className={styles.accountTheme}>
        <span>Aparência</span>
        <ThemeSelector />
      </div>
      {accountActions}
    </div>
  )
  return (
    <>
      <RestoreSidebarState />
      <a href="#main-content" className={styles.skipLink}>
        Ir para o conteúdo
      </a>
      {!isMobile && (
        <Sidebar variant="inset" collapsible="icon" className={styles.appShell}>
          <SidebarHeader>
            <SidebarBrand />
          </SidebarHeader>
          <SidebarContent className="gap-0">
            {navigationGroups.map((group) => (
              <SidebarGroup key={group.label ?? "principal"}>
                {group.label && (
                  <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
                )}
                <SidebarGroupContent>
                  <SidebarMenu>
                    {group.items.map(({ href, label, icon }) => {
                      const isActive =
                        pathname === href ||
                        (href !== "/" && pathname.startsWith(`${href}/`))
                      return (
                        <SidebarMenuItem key={href}>
                          <SidebarMenuButton
                            tooltip={label}
                            isActive={isActive}
                            className="transition-colors duration-150"
                            render={
                              <Link
                                href={href}
                                aria-current={isActive ? "page" : undefined}
                              />
                            }
                          >
                            {icon}
                            <span className="group-data-[collapsible=icon]:sr-only">
                              {label}
                            </span>
                            <NavigationPending />
                          </SidebarMenuButton>
                        </SidebarMenuItem>
                      )
                    })}
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            ))}
          </SidebarContent>
          <SidebarFooter>
            <SidebarMenu>
              <SidebarMenuItem>
                <Popover open={accountOpen} onOpenChange={setAccountOpen} modal>
                  <PopoverTrigger
                    render={
                      <SidebarMenuButton
                        size="lg"
                        title={displayName}
                        aria-label={`Abrir menu da conta de ${displayName}`}
                        aria-haspopup="dialog"
                        aria-expanded={accountOpen}
                        className={`${styles.profile} h-12 w-full justify-start gap-2 rounded-lg px-2 text-sidebar-foreground transition-colors duration-150 group-data-[collapsible=icon]:size-8! group-data-[collapsible=icon]:justify-center! group-data-[collapsible=icon]:p-0! hover:bg-sidebar-accent hover:text-sidebar-accent-foreground`}
                      />
                    }
                  >
                    <Avatar
                      size="sm"
                      className="size-7 shrink-0 rounded-lg bg-sidebar-accent"
                    >
                      <AvatarFallback className="rounded-lg bg-sidebar-accent text-[0.6rem] font-semibold text-sidebar-accent-foreground">
                        {initials(displayName)}
                      </AvatarFallback>
                    </Avatar>
                    <span className="min-w-0 flex-1 text-left group-data-[collapsible=icon]:hidden">
                      <span className="block truncate font-medium text-sidebar-foreground">
                        {displayName}
                      </span>
                    </span>
                  </PopoverTrigger>
                  <PopoverContent
                    withBackdrop
                    side="right"
                    align="end"
                    sideOffset={8}
                    className={styles.accountPopover}
                  >
                    <div className={styles.accountHeading}>
                      <Avatar className="size-10 rounded-xl bg-sidebar-accent">
                        <AvatarFallback>{initials(displayName)}</AvatarFallback>
                      </Avatar>
                      <div>
                        <p className={styles.accountName}>{displayName}</p>
                        <p className={styles.accountCaption}>
                          Conta e aparência
                        </p>
                      </div>
                    </div>
                    {accountContent}
                  </PopoverContent>
                </Popover>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarFooter>
        </Sidebar>
      )}
      <SidebarInset
        id="main-content"
        tabIndex={-1}
        className={styles.appContent}
      >
        <div className={styles.appPage}>{children}</div>
      </SidebarInset>
      <nav aria-label="Acesso rápido" className={styles.mobileDock}>
        <Button
          variant="ghost"
          onClick={() => setPanel("account")}
          aria-label="Conta e aparência"
        >
          <LuUserRound />
          <span>Conta</span>
        </Button>
        <Link
          href="/"
          className={styles.mobileDockHome}
          aria-label="Início"
          aria-current={pathname === "/" ? "page" : undefined}
        >
          <LuHouse aria-hidden="true" />
        </Link>
        <Button
          variant="ghost"
          onClick={() => setPanel("navigation")}
          aria-label="Abrir navegação"
        >
          <LuMenu />
          <span>Menu</span>
        </Button>
      </nav>
      <Sheet
        open={panel !== null}
        onOpenChange={(open) => {
          if (!open) setPanel(null)
        }}
      >
        <SheetContent
          className={styles.shellPanel}
          style={{ height: "auto", maxHeight: "85dvh" }}
        >
          <SheetHeader>
            <SheetTitle>
              {panel === "account" ? displayName : "Seu espaço"}
            </SheetTitle>
            <SheetDescription>
              {panel === "account" ? "Conta e aparência" : "Navegue pelo Ozma"}
            </SheetDescription>
          </SheetHeader>
          {panel === "navigation" ? (
            <nav className={styles.navigation} aria-label="Navegação principal">
              {navigationGroups.map((group) => (
                <div key={group.label ?? "principal"}>
                  {group.label && <p>{group.label}</p>}
                  {group.items.map(({ href, label, icon }) => (
                    <Link
                      key={href}
                      href={href}
                      onClick={() => setPanel(null)}
                      aria-current={
                        pathname === href ||
                        (href !== "/" && pathname.startsWith(`${href}/`))
                          ? "page"
                          : undefined
                      }
                    >
                      {icon}
                      {label}
                    </Link>
                  ))}
                </div>
              ))}
            </nav>
          ) : (
            accountContent
          )}
        </SheetContent>
      </Sheet>
    </>
  )
}

export function AppShell(props: ShellProps) {
  return (
    <SidebarProvider defaultOpen={props.defaultOpen}>
      <ShellContent {...props} />
    </SidebarProvider>
  )
}
