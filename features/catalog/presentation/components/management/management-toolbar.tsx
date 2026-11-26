"use client"

import { useEffect, useRef, useState } from "react"
import {
  AnimatePresence,
  m,
  useReducedMotion,
  type Variants,
} from "motion/react"
import {
  FaCheck,
  FaList,
  FaMagnifyingGlass,
  FaMinus,
  FaTableCells,
  FaXmark,
} from "react-icons/fa6"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group"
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

export function ManagementToolbar({
  search,
  onSearch,
  active,
  onActive,
  grid,
  onGrid,
  placeholder,
}: {
  search: string
  onSearch: (value: string) => void
  active: boolean
  onActive: (value: boolean) => void
  grid: boolean
  onGrid: (value: boolean) => void
  placeholder: string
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
      setDraft((prev) => {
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

  return (
    <div className="mg-toolbar">
      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault()
          onSearch(draft.trim())
        }}
      >
        <InputGroup className="h-11 overflow-hidden rounded-xl border-border">
          <InputGroupAddon className="pl-3.5 text-muted-foreground">
            <FaMagnifyingGlass />
          </InputGroupAddon>
          <m.div
            className="relative flex min-w-0 flex-1 items-center"
            animate={
              isClearing ? { opacity: 0.45, x: -3 } : { opacity: 1, x: 0 }
            }
            transition={{ duration: 0.14, ease: "easeOut" }}
          >
            <InputGroupInput
              ref={input}
              className="peer placeholder:text-transparent"
              value={draft}
              aria-label={placeholder}
              placeholder={placeholder}
              onChange={(event) => {
                if (clearTimer.current) {
                  clearInterval(clearTimer.current)
                  clearTimer.current = null
                  setIsClearing(false)
                }
                setDraft(event.target.value)
              }}
            />
            {!draft && (
              <AnimatePresence initial={false}>
                <m.span
                  key={placeholder}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-2.5 hidden truncate text-base text-muted-foreground peer-placeholder-shown:block md:text-sm"
                  initial={
                    reduceMotion
                      ? false
                      : { opacity: 0, y: motionTokens.interactionOffsetY }
                  }
                  animate={{ opacity: 1, y: 0 }}
                  exit={
                    reduceMotion
                      ? { opacity: 0, transition: { duration: 0 } }
                      : { opacity: 0, y: -motionTokens.interactionOffsetY }
                  }
                  transition={{
                    duration: reduceMotion
                      ? 0
                      : motionTokens.interactionDuration,
                    ease: motionTokens.ease,
                  }}
                >
                  {placeholder}
                </m.span>
              </AnimatePresence>
            )}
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
                    <InputGroupButton
                      className="size-8 rounded-lg"
                      type="submit"
                      aria-label="Pesquisar"
                    >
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
      <button
        className="mg-status-filter"
        type="button"
        role="switch"
        aria-checked={active}
        aria-label="Mostrar registros ativos"
        onClick={() => onActive(!active)}
      >
        <span className="mg-track" data-on={active}>
          <i>{active ? <FaCheck /> : <FaMinus />}</i>
        </span>
        {active ? "Ativos" : "Inativos"}
      </button>
      <div className="mg-view" role="group" aria-label="Visualização">
        <button
          aria-label="Visualização em tabela"
          aria-pressed={!grid}
          onClick={() => onGrid(false)}
        >
          <FaList />
        </button>
        <button
          aria-label="Visualização em grade"
          aria-pressed={grid}
          onClick={() => onGrid(true)}
        >
          <FaTableCells />
        </button>
      </div>
    </div>
  )
}
