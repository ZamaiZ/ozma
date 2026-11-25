"use client"

import { useEffect, useRef, useState, type ReactNode } from "react"
import { AnimatePresence, m, useReducedMotion, type Variants } from "motion/react"
import {
  FaCheck,
  FaChevronLeft,
  FaChevronRight,
  FaFolder,
  FaTableCells,
  FaList,
  FaMinus,
  FaMagnifyingGlass,
  FaXmark,
} from "react-icons/fa6"
import { Button } from "@/components/ui/button"
import { SidebarCollapseButton } from "@/components/layout/sidebar-collapse-button"
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group"
import { NativeSelect } from "@/components/ui/native-select"
import { Skeleton } from "@/components/ui/skeleton"
import { motionTokens } from "@/components/motion/tokens"

const searchActionsContainerVariants: Variants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.16,
      staggerDirection: -1,
    },
  },
  exit: {
    transition: {
      staggerChildren: 0.12,
      staggerDirection: 1,
    },
  },
}

const searchActionItemVariants: Variants = {
  hidden: {
    opacity: 0,
    y: 14,
    scale: 0.85,
  },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      duration: 0.22,
      ease: [0.22, 1, 0.36, 1],
    },
  },
  exit: {
    opacity: 0,
    y: 12,
    scale: 0.85,
    transition: {
      duration: 0.16,
      ease: "easeIn",
    },
  },
}

export function ManagementHeader({ title, breadcrumb, actions }: { title: string; breadcrumb: ReactNode; actions: ReactNode }) {
  return <header className="mg-header"><h1 className="sr-only">{title}</h1><div className="mg-header__primary"><SidebarCollapseButton /><nav aria-label="Caminho da página">{breadcrumb}</nav></div><div className="mg-actions">{actions}</div></header>
}

export function ManagementToolbar({ search, onSearch, active, onActive, grid, onGrid, placeholder }: {
  search: string; onSearch: (value: string) => void; active: boolean; onActive: (value: boolean) => void;
  grid: boolean; onGrid: (value: boolean) => void; placeholder: string
}) {
  const [draft, setDraft] = useState(search)
  const [isClearing, setIsClearing] = useState(false)
  const reduceMotion = useReducedMotion() ?? false
  const input = useRef<HTMLInputElement>(null)
  const clearTimer = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    setDraft(search)
  }, [search])

  useEffect(() => {
    return () => {
      if (clearTimer.current) clearInterval(clearTimer.current)
    }
  }, [])

  const handleClear = () => {
    if (isClearing) return

    if (!draft) {
      onSearch("")
      input.current?.focus()
      return
    }

    setIsClearing(true)
    if (clearTimer.current) clearInterval(clearTimer.current)

    const step = Math.max(1, Math.ceil(draft.length / 10))
    clearTimer.current = setInterval(() => {
      setDraft(prev => {
        if (prev.length <= step) {
          if (clearTimer.current) clearInterval(clearTimer.current)
          clearTimer.current = null
          setIsClearing(false)
          onSearch("")
          input.current?.focus()
          return ""
        }
        return prev.slice(0, -step)
      })
    }, 18)
  }

  const hasQuery = Boolean(draft.trim() || search)

  return <div className="mg-toolbar">
    <form role="search" onSubmit={event => { event.preventDefault(); onSearch(draft.trim()) }}>
      <InputGroup className="h-11 overflow-hidden rounded-xl border-border">
        <InputGroupAddon className="pl-3.5 text-muted-foreground"><FaMagnifyingGlass /></InputGroupAddon>
        <m.div
          className="relative flex min-w-0 flex-1 items-center"
          animate={isClearing ? { opacity: 0.45, x: -3 } : { opacity: 1, x: 0 }}
          transition={{ duration: 0.14, ease: "easeOut" }}
        >
          <InputGroupInput
            ref={input}
            className="peer placeholder:text-transparent"
            value={draft}
            aria-label={placeholder}
            placeholder={placeholder}
            onChange={event => {
              if (clearTimer.current) {
                clearInterval(clearTimer.current)
                clearTimer.current = null
                setIsClearing(false)
              }
              setDraft(event.target.value)
            }}
          />
          {!draft && <AnimatePresence initial={false}>
            <m.span
              key={placeholder}
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-2.5 hidden truncate text-base text-muted-foreground peer-placeholder-shown:block md:text-sm"
              initial={reduceMotion ? false : { opacity: 0, y: motionTokens.interactionOffsetY }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, y: -motionTokens.interactionOffsetY }}
              transition={{ duration: reduceMotion ? 0 : motionTokens.interactionDuration, ease: motionTokens.ease }}
            >
              {placeholder}
            </m.span>
          </AnimatePresence>}
        </m.div>
        <InputGroupAddon align="inline-end" className="pr-1.5">
          <AnimatePresence initial={false}>
            {hasQuery && (
              <m.div
                key="search-actions"
                variants={searchActionsContainerVariants}
                initial="hidden"
                animate="visible"
                exit="exit"
                className="flex items-center gap-1.5"
              >
                <m.div variants={searchActionItemVariants}>
                  <InputGroupButton className="size-8 rounded-lg" type="submit" aria-label="Pesquisar">
                    <FaMagnifyingGlass />
                  </InputGroupButton>
                </m.div>
                <m.div variants={searchActionItemVariants}>
                  <InputGroupButton
                    className="size-8 rounded-lg"
                    type="button"
                    aria-label="Limpar pesquisa"
                    onClick={handleClear}
                  >
                    <FaXmark />
                  </InputGroupButton>
                </m.div>
              </m.div>
            )}
          </AnimatePresence>
        </InputGroupAddon>
      </InputGroup>
    </form>
    <button className="mg-status-filter" type="button" role="switch" aria-checked={active} aria-label="Mostrar registros ativos" onClick={() => onActive(!active)}>
      <span className="mg-track" data-on={active}><i>{active ? <FaCheck /> : <FaMinus />}</i></span>{active ? "Ativos" : "Inativos"}
    </button>
    <div className="mg-view" role="group" aria-label="Visualização">
      <button aria-label="Visualização em tabela" aria-pressed={!grid} onClick={() => onGrid(false)}><FaList /></button>
      <button aria-label="Visualização em grade" aria-pressed={grid} onClick={() => onGrid(true)}><FaTableCells /></button>
    </div>
  </div>
}

export function StatusBadge({ active, label }: { active: boolean; label?: string }) {
  return <span className="mg-badge" data-active={active}><i />{label ?? (active ? "Ativo" : "Inativo")}</span>
}

export function ManagementEmpty({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return <div className="mg-empty"><span aria-hidden="true" className="mg-empty-symbol"><FaFolder /></span><h3>{title}</h3>{description && <p>{description}</p>}{action}</div>
}

export function ListError({ error, retry }: { error: string; retry: () => void }) {
  return <div className="mg-error" role="alert"><span>{error}</span><Button variant="outline" onClick={retry}>Tentar novamente</Button></div>
}

export function ListSkeleton({ cards = false }: { cards?: boolean }) {
  return <div className={cards ? "mg-cards" : "mg-skeleton-table"} role="status" aria-label="Carregando registros">{Array.from({length: cards ? 3 : 6}, (_, i) => <Skeleton key={i} className={cards ? "h-44 rounded-xl" : "h-12 w-full"} />)}</div>
}

export function ManagementPagination({ page, pageSize, total, onPage, onSize }: {
  page: number; pageSize: number; total: number; onPage: (p: number) => void; onSize: (s: number) => void
}) {
  const ref = useRef<HTMLElement>(null)
  const [width, setWidth] = useState(600)
  useEffect(() => {
    if (!ref.current) return
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [])
  const last = Math.ceil(total / pageSize)
  const slots = Math.max(3, Math.min(15, Math.floor((width - 390) / 44)))
  const pages = new Set<number>()
  if (last) {
    pages.add(1); pages.add(last); pages.add(page)
    for (let distance = 1; pages.size < Math.min(slots, last); distance++) {
      if (page - distance > 1) pages.add(page - distance)
      if (page + distance < last && pages.size < slots) pages.add(page + distance)
    }
  }
  const ordered = [...pages].sort((a,b) => a-b)
  return <footer ref={ref} className="mg-pagination"><span>Exibindo {total ? (page - 1) * pageSize + 1 : 0}–{Math.min(page * pageSize,total)} de {total} itens</span>
    <NativeSelect aria-label="Itens por página" value={pageSize} onChange={event => onSize(Number(event.target.value))}>{[20, 50, 100, 200].map(n => <option key={n}>{n}</option>)}</NativeSelect>
    <nav aria-label="Páginas"><button disabled={page <= 1} aria-label="Página anterior" onClick={() => onPage(page-1)}><FaChevronLeft /></button>{ordered.map((n, i) => <span key={n}>{i > 0 && n - ordered[i-1] > 1 && <i aria-hidden="true">…</i>}<button aria-current={n === page ? "page" : undefined} aria-label={`Página ${n}`} onClick={() => onPage(n)}>{n}</button></span>)}<button disabled={page >= last} aria-label="Próxima página" onClick={() => onPage(page+1)}><FaChevronRight /></button></nav>
  </footer>
}
