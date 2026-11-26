"use client"

import { useRef, useState, type ReactElement } from "react"
import {
  FiEdit2,
  FiEye,
  FiMoreVertical,
  FiPower,
  FiTrash2,
} from "react-icons/fi"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from "@/components/ui/context-menu"
import type { CatalogRecord } from "@/features/catalog/application/contracts/catalog-read"

export type CatalogAction = "detail" | "edit" | "status" | "delete"
export type Act = (record: CatalogRecord, action: CatalogAction) => void
type Props = { record: CatalogRecord; onAction: Act }

function entries(record: CatalogRecord) {
  return [
    { action: "detail", label: "Ver detalhes", icon: FiEye },
    { action: "edit", label: "Editar", icon: FiEdit2 },
    {
      action: "status",
      label: record.isActive ? "Desativar" : "Ativar",
      icon: FiPower,
    },
    {
      action: "delete",
      label: record.canDelete ? "Excluir" : "Em uso · exclusão indisponível",
      icon: FiTrash2,
    },
  ] as const
}
function Items({ record, onAction, context }: Props & { context?: boolean }) {
  return entries(record).map(({ action, label, icon: Icon }) => {
    const props = {
      className: "min-h-11",
      variant:
        action === "delete" ? ("destructive" as const) : ("default" as const),
      disabled: action === "delete" && !record.canDelete,
      onClick: (event: { stopPropagation: () => void }) => {
        event.stopPropagation()
        onAction(record, action)
      },
    }
    return context ? (
      <ContextMenuItem key={action} {...props}>
        <Icon />
        {label}
      </ContextMenuItem>
    ) : (
      <DropdownMenuItem key={action} {...props}>
        <Icon />
        {label}
      </DropdownMenuItem>
    )
  })
}
export function RecordMenu(props: Props) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Ações para ${props.record.name}`}
        className="mg-icon"
        onClick={(e) => e.stopPropagation()}
      >
        <FiMoreVertical />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <Items {...props} />
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
export function RecordContext({
  children,
  ...props
}: Props & { children: ReactElement }) {
  const suppress = useRef(false)
  const [open, setOpen] = useState(false)
  return (
    <ContextMenu
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (next) suppress.current = true
      }}
    >
      <ContextMenuTrigger
        render={children}
        onPointerDownCapture={() => {
          suppress.current = false
        }}
        onClickCapture={(e) => {
          if (suppress.current) {
            e.preventDefault()
            e.stopPropagation()
            suppress.current = false
          }
        }}
      />
      <ContextMenuContent>
        <Items context {...props} />
      </ContextMenuContent>
    </ContextMenu>
  )
}
