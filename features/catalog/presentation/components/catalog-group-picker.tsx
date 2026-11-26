"use client"

import { useEffect, useRef, useState } from "react"
import {
  FiChevronDown,
  FiFolderPlus,
  FiPlus,
  FiRefreshCw,
  FiSearch,
} from "react-icons/fi"
import {
  Combobox,
  ComboboxInput,
  ComboboxContent,
  ComboboxList,
  ComboboxItem,
} from "@/components/ui/combobox"
import { useCatalogService } from "../context/catalog-service-context"

export type GroupOption = { id: string; name: string }
type Props = {
  id: string
  value: GroupOption | null
  onChange: (group: GroupOption | null) => void
  onCreated: () => void
  onBusy: (busy: boolean) => void
  disabled: boolean
  error?: string
}

export function CatalogGroupPicker({
  id,
  value,
  onChange,
  onCreated,
  onBusy,
  disabled,
  error,
}: Props) {
  const catalog = useCatalogService()
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState("")
  const [page, setPage] = useState(1)
  const [options, setOptions] = useState<GroupOption[]>([])
  const [more, setMore] = useState(false)
  const [loading, setLoading] = useState(false)
  const [failure, setFailure] = useState("")
  const [refresh, setRefresh] = useState(0)
  const creating = useRef(false)
  useEffect(() => {
    const invalidate = () => {
      setPage(1)
      setRefresh((n) => n + 1)
    }
    window.addEventListener("ozma:catalog-changed", invalidate)
    return () => window.removeEventListener("ozma:catalog-changed", invalidate)
  }, [])
  useEffect(() => {
    if (!open) return
    let active = true
    setLoading(true)
    setFailure("")
    const timer = window.setTimeout(() => {
      catalog
        .listGroups({ search, status: "active", page, pageSize: 25 })
        .then((result) => {
          if (!active) return
          setOptions((previous) =>
            page === 1
              ? result.rows
              : [
                  ...new Map(
                    [...previous, ...result.rows].map((group) => [
                      group.id,
                      group,
                    ])
                  ).values(),
                ]
          )
          setMore(result.hasMore)
        })
        .catch((reason) => {
          if (active)
            setFailure(
              reason instanceof Error
                ? reason.message
                : "Falha ao buscar grupos."
            )
        })
        .finally(() => {
          if (active) setLoading(false)
        })
    }, 120)
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [catalog, open, search, page, refresh])

  const trimmed = search.trim()
  const normalized =
    trimmed.charAt(0).toLocaleUpperCase("pt-BR") + trimmed.slice(1)
  const items = [...options]
  if (more && !failure && !loading)
    items.push({ id: "more", name: "Carregar mais grupos" })
  if (failure) items.push({ id: "retry", name: "Tentar novamente" })
  if (
    !loading &&
    !failure &&
    normalized.length >= 2 &&
    normalized.length <= 80 &&
    !options.some(
      (option) =>
        option.name.toLocaleLowerCase("pt-BR") ===
        trimmed.toLocaleLowerCase("pt-BR")
    )
  )
    items.push({ id: "create", name: "Criar grupo “" + normalized + "”" })

  async function select(next: GroupOption | null) {
    if (!next || creating.current) return
    if (next.id === "retry" || next.id === "more") {
      if (next.id === "more") setPage((p) => p + 1)
      else setRefresh((n) => n + 1)
      setOpen(true)
      return
    }
    if (next.id !== "create") {
      onChange(next)
      setOpen(false)
      return
    }
    creating.current = true
    onBusy(true)
    try {
      const created = await catalog.createInlineGroup(normalized)
      onChange(created)
      setOpen(false)
      onCreated()
    } catch (reason) {
      setFailure(
        reason instanceof Error ? reason.message : "Falha ao criar grupo."
      )
    } finally {
      creating.current = false
      onBusy(false)
    }
  }

  return (
    <div className="grid gap-2">
      <label htmlFor={id} className="font-medium">
        Grupo muscular
      </label>
      <Combobox<GroupOption>
        items={items}
        filter={null}
        value={value}
        open={open}
        onOpenChange={(next, details) => {
          if (details.reason === "item-press") return
          setOpen(next)
          if (next) {
            setSearch("")
            setOptions([])
            setMore(false)
            setPage(1)
          }
        }}
        onInputValueChange={(text, details) => {
          if (
            details.reason === "input-change" ||
            details.reason === "input-clear"
          ) {
            setSearch(text)
            setOptions([])
            setMore(false)
            setPage(1)
          }
        }}
        itemToStringLabel={(item) => item.name}
        isItemEqualToValue={(a, b) => a.id === b.id}
        onValueChange={select}
        disabled={disabled}
      >
        <ComboboxInput
          id={id}
          aria-invalid={!!error}
          aria-describedby={error ? id + "-error" : undefined}
          triggerAriaLabel="Mostrar grupos"
          placeholder="Buscar grupo"
          className="min-h-11"
        />
        <ComboboxContent>
          {loading && (
            <p className="p-2 text-muted-foreground" role="status">
              Buscando grupos…
            </p>
          )}
          {failure && (
            <p className="p-2 text-destructive" role="alert">
              {failure}
            </p>
          )}
          {!loading && !failure && !items.length && (
            <div className="mg-picker-empty">
              <span>
                <FiSearch />
              </span>
              <strong>
                {trimmed
                  ? "Nenhum grupo encontrado"
                  : "Busque um grupo muscular"}
              </strong>
              <small>
                {trimmed
                  ? "Tente outro termo ou informe ao menos duas letras para criar."
                  : "Digite um nome para localizar ou criar um grupo."}
              </small>
            </div>
          )}
          <ComboboxList>
            {(item: GroupOption) => (
              <ComboboxItem key={item.id} value={item} className="min-h-11">
                {item.id === "create" ? (
                  <FiPlus className="text-primary" />
                ) : item.id === "more" ? (
                  <FiChevronDown />
                ) : item.id === "retry" ? (
                  <FiRefreshCw />
                ) : (
                  <FiFolderPlus className="text-muted-foreground" />
                )}
                <span className="truncate">{item.name}</span>
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
      {error && (
        <p id={id + "-error"} className="text-destructive" role="alert">
          {error}
        </p>
      )}
      {failure && !open && (
        <p role="alert" className="text-destructive">
          {failure}
        </p>
      )}
    </div>
  )
}
