"use client"

import type { ReactNode } from "react"

import { buttonVariants } from "@/components/ui/button"
import { RevealGroup, RevealItem } from "@/components/motion/reveal"
import { ThemeSelector } from "@/components/theme/theme-selector"
import {
  CircleCheckIcon,
  InfoIcon,
  OctagonXIcon,
  TriangleAlertIcon,
} from "@/components/ui/icons"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import {
  Combobox,
  ComboboxContent,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox"
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from "@/components/ui/context-menu"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card"
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@/components/ui/navigation-menu"
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"

const triggerClassName = buttonVariants({
  variant: "outline",
  className: "min-h-11 w-full justify-start",
})

const frameworks = ["Dialog", "Sheet", "Drawer", "Popover"]

const statusSamples = [
  {
    label: "Sucesso",
    detail: "Treino registrado",
    icon: CircleCheckIcon,
    className: "bg-success-surface text-success-text",
  },
  {
    label: "Atenção",
    detail: "Revise sua hidratação",
    icon: TriangleAlertIcon,
    className: "bg-warning-surface text-warning-text",
  },
  {
    label: "Informação",
    detail: "Plano atualizado",
    icon: InfoIcon,
    className: "bg-info-surface text-info-text",
  },
  {
    label: "Erro",
    detail: "Não foi possível salvar",
    icon: OctagonXIcon,
    className: "bg-danger-surface text-danger-text",
  },
]

const domainSamples = [
  { label: "Treinamento", className: "bg-chart-1" },
  { label: "Nutrição", className: "bg-chart-2" },
  { label: "Sono e recuperação", className: "bg-chart-3" },
  { label: "Hidratação", className: "bg-chart-4" },
  { label: "Saúde e biometria", className: "bg-chart-5" },
]

function TestCard({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children: ReactNode
}) {
  return (
    <article className="flex h-full min-w-0 flex-col gap-4 rounded-2xl border border-border bg-card p-4 shadow-sm">
      <div>
        <h2 className="font-medium tracking-tight">{title}</h2>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          {description}
        </p>
      </div>
      {children}
    </article>
  )
}

export function OverlayPlayground() {
  return (
    <main
      lang="pt-BR"
      className="mx-auto flex min-h-svh w-full max-w-6xl flex-col gap-8 px-4 py-8 sm:px-6 sm:py-12"
    >
      <header className="flex max-w-2xl flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <RevealGroup mode="sequence">
            <RevealItem>
              <p className="text-xs font-semibold tracking-[0.18em] text-primary uppercase">
                Ozma · Vital
              </p>
            </RevealItem>
            <RevealItem className="mt-3">
              <h1 className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
                Playground de overlays
              </h1>
            </RevealItem>
            <RevealItem className="mt-3">
              <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
                Abra um componente e use Voltar no celular ou Esc no desktop. No
                diálogo, abra a segunda camada para confirmar que elas fecham
                uma de cada vez.
              </p>
            </RevealItem>
            <RevealItem className="mt-5">
              <div className="rounded-xl border border-border bg-muted px-4 py-3 text-sm leading-relaxed text-muted-foreground">
                <span className="font-medium text-foreground">
                  Sheet responsivo:
                </span>{" "}
                lateral no desktop; no mobile, sobe da parte inferior com alça
                no topo.
              </div>
            </RevealItem>
          </RevealGroup>
        </div>
        <RevealItem delayMs={280}>
          <ThemeSelector />
        </RevealItem>
      </header>

      <section
        aria-label="Cores de status e domínios da identidade Vital"
        className="grid gap-5 rounded-2xl border border-border bg-card p-4 sm:p-5 lg:grid-cols-[1fr_auto] lg:items-center"
      >
        <div>
          <RevealGroup mode="sequence">
            <RevealItem>
              <h2 className="font-medium tracking-tight">
                Cores da identidade
              </h2>
            </RevealItem>
            <RevealItem className="mt-1">
              <p className="text-sm text-muted-foreground">
                Status usam rótulos e ícones; cada domínio de dados também tem
                um nome.
              </p>
            </RevealItem>
          </RevealGroup>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2">
            <RevealGroup mode="viewport">
              {statusSamples.map((status) => {
                const StatusIcon = status.icon

                return (
                  <RevealItem
                    key={status.label}
                    as="li"
                    className={`flex min-h-11 items-center gap-2 rounded-lg px-3 py-2 text-sm ${status.className}`}
                  >
                    <StatusIcon aria-hidden="true" />
                    <span className="font-medium">{status.label}:</span>
                    <span>{status.detail}</span>
                  </RevealItem>
                )
              })}
            </RevealGroup>
          </ul>
        </div>
        <ul
          aria-label="Domínios de dados"
          className="flex flex-wrap gap-x-4 gap-y-2 lg:max-w-64 lg:flex-col"
        >
          <RevealGroup mode="viewport">
            {domainSamples.map((domain) => (
              <RevealItem
                key={domain.label}
                as="li"
                className="flex items-center gap-2 text-sm"
              >
                <span
                  aria-hidden="true"
                  className={`size-2.5 shrink-0 rounded-full ${domain.className}`}
                />
                <span className="text-muted-foreground">{domain.label}</span>
              </RevealItem>
            ))}
          </RevealGroup>
        </ul>
      </section>

      <section
        aria-label="Componentes de overlay"
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
      >
        <RevealGroup mode="viewport">
          <RevealItem className="h-full">
            <Dialog>
              <TestCard
                title="Dialog · camadas"
                description="Abra o diálogo interno e pressione Voltar duas vezes."
              >
                <DialogTrigger className={triggerClassName}>
                  Abrir Dialog
                </DialogTrigger>
              </TestCard>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Dialog principal</DialogTitle>
                  <DialogDescription>
                    A primeira ação de Voltar deve fechar apenas a camada que
                    está na frente.
                  </DialogDescription>
                </DialogHeader>
                <Dialog>
                  <DialogTrigger className={triggerClassName}>
                    Abrir segundo Dialog
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Segunda camada</DialogTitle>
                      <DialogDescription>
                        Voltar deve fechar esta camada antes do Dialog
                        principal.
                      </DialogDescription>
                    </DialogHeader>
                  </DialogContent>
                </Dialog>
              </DialogContent>
            </Dialog>
          </RevealItem>

          <RevealItem className="h-full">
            <AlertDialog>
              <TestCard
                title="AlertDialog"
                description="Confirmação modal com fechamento por Voltar."
              >
                <AlertDialogTrigger className={triggerClassName}>
                  Abrir AlertDialog
                </AlertDialogTrigger>
              </TestCard>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Fechar confirmação?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Use Voltar ou o botão abaixo para dispensar este alerta.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Fechar</AlertDialogCancel>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </RevealItem>

          <RevealItem className="h-full">
            <Sheet>
              <TestCard
                title="Sheet"
                description="No mobile vem de baixo; no desktop, da lateral."
              >
                <SheetTrigger className={triggerClassName}>
                  Abrir Sheet
                </SheetTrigger>
              </TestCard>
              <SheetContent>
                <SheetHeader>
                  <SheetTitle>Sheet responsivo</SheetTitle>
                  <SheetDescription>
                    Pressione Voltar para fechar sem sair da página.
                  </SheetDescription>
                </SheetHeader>
                <div className="px-4 pb-4 text-sm leading-relaxed text-muted-foreground">
                  No celular, confira a entrada por baixo e a alça centralizada
                  no topo. No desktop, confira a entrada pela direita.
                </div>
              </SheetContent>
            </Sheet>
          </RevealItem>

          <RevealItem className="h-full">
            <Drawer showSwipeHandle>
              <TestCard
                title="Drawer"
                description="Drawer móvel com alça e gesto próprio."
              >
                <DrawerTrigger className={triggerClassName}>
                  Abrir Drawer
                </DrawerTrigger>
              </TestCard>
              <DrawerContent>
                <DrawerHeader>
                  <DrawerTitle>Drawer</DrawerTitle>
                  <DrawerDescription>
                    Teste Voltar e o gesto de arrastar pela alça.
                  </DrawerDescription>
                </DrawerHeader>
              </DrawerContent>
            </Drawer>
          </RevealItem>

          <RevealItem className="h-full">
            <Popover>
              <TestCard
                title="Popover"
                description="Camada ancorada a um botão."
              >
                <PopoverTrigger className={triggerClassName}>
                  Abrir Popover
                </PopoverTrigger>
              </TestCard>
              <PopoverContent>
                <PopoverTitle>Popover</PopoverTitle>
                <PopoverDescription>
                  Voltar deve dispensar este painel.
                </PopoverDescription>
              </PopoverContent>
            </Popover>
          </RevealItem>

          <RevealItem className="h-full">
            <DropdownMenu>
              <TestCard
                title="DropdownMenu"
                description="Abra o submenu para testar a pilha de menus."
              >
                <DropdownMenuTrigger className={triggerClassName}>
                  Abrir menu
                </DropdownMenuTrigger>
              </TestCard>
              <DropdownMenuContent>
                <DropdownMenuItem>Primeira opção</DropdownMenuItem>
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger>Mais opções</DropdownMenuSubTrigger>
                  <DropdownMenuSubContent>
                    <DropdownMenuItem>Opção aninhada</DropdownMenuItem>
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
              </DropdownMenuContent>
            </DropdownMenu>
          </RevealItem>

          <RevealItem className="h-full">
            <ContextMenu>
              <TestCard
                title="ContextMenu"
                description="No celular, pressione e segure o botão."
              >
                <ContextMenuTrigger className={triggerClassName}>
                  Pressione e segure
                </ContextMenuTrigger>
              </TestCard>
              <ContextMenuContent>
                <ContextMenuItem>Opção do contexto</ContextMenuItem>
                <ContextMenuItem>Outra opção</ContextMenuItem>
              </ContextMenuContent>
            </ContextMenu>
          </RevealItem>

          <RevealItem className="h-full">
            <TestCard
              title="Select"
              description="Lista de opções em uma camada própria."
            >
              <Select>
                <SelectTrigger className="min-h-11 w-full">
                  <SelectValue placeholder="Abrir Select" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="dialog">Dialog</SelectItem>
                  <SelectItem value="sheet">Sheet</SelectItem>
                  <SelectItem value="drawer">Drawer</SelectItem>
                </SelectContent>
              </Select>
            </TestCard>
          </RevealItem>

          <RevealItem className="h-full">
            <TestCard
              title="Combobox"
              description="Toque no campo para abrir as opções filtráveis."
            >
              <Combobox items={frameworks}>
                <ComboboxInput
                  aria-label="Filtrar overlays"
                  placeholder="Buscar componente"
                  className="w-full"
                />
                <ComboboxContent>
                  <ComboboxList>
                    {frameworks.map((framework) => (
                      <ComboboxItem key={framework} value={framework}>
                        {framework}
                      </ComboboxItem>
                    ))}
                  </ComboboxList>
                </ComboboxContent>
              </Combobox>
            </TestCard>
          </RevealItem>

          <RevealItem className="h-full">
            <TooltipProvider>
              <Tooltip>
                <TestCard
                  title="Tooltip"
                  description="Toque ou foque o botão antes de usar Voltar."
                >
                  <TooltipTrigger className={triggerClassName}>
                    Focar para abrir Tooltip
                  </TooltipTrigger>
                </TestCard>
                <TooltipContent>Tooltip de teste</TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </RevealItem>

          <RevealItem className="h-full">
            <HoverCard>
              <TestCard
                title="HoverCard"
                description="Teste foco/toque e depois Voltar."
              >
                <HoverCardTrigger className={triggerClassName}>
                  Abrir HoverCard
                </HoverCardTrigger>
              </TestCard>
              <HoverCardContent>
                <p className="text-sm">Prévia de conteúdo em uma camada.</p>
              </HoverCardContent>
            </HoverCard>
          </RevealItem>

          <RevealItem className="w-full sm:col-span-2 lg:col-span-3">
            <NavigationMenu className="w-full max-w-none flex-col items-stretch rounded-2xl border border-border bg-card p-4 shadow-sm">
              <p className="text-sm font-medium tracking-tight">
                NavigationMenu
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Abra o item e use Voltar para recolher o painel.
              </p>
              <NavigationMenuList className="mt-3 w-full justify-start">
                <NavigationMenuItem>
                  <NavigationMenuTrigger className="min-h-11 w-full justify-between">
                    Abrir navegação
                  </NavigationMenuTrigger>
                  <NavigationMenuContent className="p-4">
                    <p className="text-sm">Conteúdo do painel de navegação.</p>
                  </NavigationMenuContent>
                </NavigationMenuItem>
              </NavigationMenuList>
            </NavigationMenu>
          </RevealItem>
        </RevealGroup>
      </section>
    </main>
  )
}
